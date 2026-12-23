#!/usr/bin/env bash
# Runs on the EC2 instance (sent by GitHub Actions through AWS Systems Manager).
# Usage: deploy.sh <image-tag> [seed]
#   Pulls the tagged images from ECR, writes .env from SSM Parameter Store and restarts the stack.
#   With "seed", it also (re)loads the demo catalogue, users and orders into the database.
set -euo pipefail

TAG="${1:?image tag required}"
SEED="${2:-}"
APP_DIR=/opt/shopcloud
PARAM_PATH=/shopcloud/prod

TOKEN=$(curl -sfX PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 60')
AWS_REGION=$(curl -sf -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/placement/region)
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
REGISTRY="${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
export AWS_REGION REGISTRY TAG

cd "$APP_DIR"

# Values are single-quoted so Docker Compose does not expand $ inside passwords or the Mongo URI.
echo "==> Writing .env from SSM ${PARAM_PATH}"
umask 077
aws ssm get-parameters-by-path --region "$AWS_REGION" --path "$PARAM_PATH" --with-decryption \
  --query 'Parameters[].[Name,Value]' --output text \
  | awk -F'\t' -v q="'" '{ n=$1; sub(".*/", "", n); print n "=" q $2 q }' > .env.new
mv .env.new .env

echo "==> Logging in to ECR ${REGISTRY}"
aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$REGISTRY"

echo "==> Pulling images (tag ${TAG})"
docker compose -f docker-compose.prod.yml pull

echo "==> Starting containers"
docker compose -f docker-compose.prod.yml up -d --remove-orphans

# Seed when asked to, or automatically the first time (database has no users yet).
if [ "$SEED" != "seed" ]; then
  USERS=$(docker compose -f docker-compose.prod.yml exec -T api node -e "
    const m = require('mongoose');
    m.connect(process.env.MONGO_URI).then(() => m.connection.db.collection('users').countDocuments())
      .then((n) => { console.log(n); process.exit(0); }).catch(() => { console.log('error'); process.exit(0); });" 2>/dev/null || echo error)
  [ "$USERS" = "0" ] && SEED=seed && echo "==> Empty database: loading demo data"
fi
if [ "$SEED" = "seed" ]; then
  echo "==> Seeding the database"
  docker compose -f docker-compose.prod.yml run --rm api node src/seed/seed.js
fi

echo "==> Waiting for the site to answer"
for i in $(seq 1 30); do
  if curl -sf http://127.0.0.1/api/health >/dev/null; then
    echo "Healthy: $(curl -s http://127.0.0.1/api/health)"
    docker image prune -af --filter "until=72h" >/dev/null || true
    docker compose -f docker-compose.prod.yml ps
    exit 0
  fi
  sleep 3
done

echo "Site did not become healthy; recent API logs:" >&2
docker compose -f docker-compose.prod.yml logs --tail 50 api >&2
exit 1
