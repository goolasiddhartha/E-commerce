# Deploying ShopCloud to AWS

ShopCloud runs on one EC2 instance as Docker containers, with MongoDB Atlas as the database. Terraform creates the AWS
infrastructure, and every push to `main` is tested, built and deployed by GitHub Actions.

## Architecture

```
                     GitHub (push to main)
                              │
                     GitHub Actions workflow
        ┌─────────────────────┼──────────────────────────────┐
        │  1. CI: backend tests (MongoDB service),           │
        │     Angular production build, Docker builds        │
        │  2. Sign in to AWS with OIDC (no stored keys)       │
        │  3. Push images to Amazon ECR (tag = commit SHA)    │
        │  4. Run deploy.sh on the server via SSM             │
        │  5. Smoke test  http://<elastic-ip>/api/health      │
        └─────────────────────┬──────────────────────────────┘
                              │
 Visitors ── HTTP :80 ──► Elastic IP ─► EC2 t3.micro (Amazon Linux 2023, Docker)
                                         ├─ web: Nginx + Angular build  ──/api, /uploads──┐
                                         └─ api: Node.js + Express  ◄─────────────────────┘
                                               │            │
                     SSM Parameter Store ◄─────┘            └──► MongoDB Atlas (free M0)
                     (MONGO_URI, JWT_SECRET…)
                     CloudWatch Logs  /shopcloud/prod  (both containers)
```

| AWS resource | Purpose |
|---|---|
| VPC, public subnet, internet gateway | Network for the server |
| Security group | Only port 80 open; no SSH (managed through Systems Manager) |
| EC2 t3.micro + Elastic IP | Runs the containers; fixed public address |
| ECR `shopcloud-api`, `shopcloud-web` | Docker images, scanned on push, last 10 kept |
| SSM Parameter Store `/shopcloud/prod/*` | App configuration; secrets encrypted (SecureString) |
| IAM roles | EC2 role (read config and images, write logs); GitHub OIDC role (push images, run deploy) |
| CloudWatch Logs `/shopcloud/prod` | Container logs, kept 14 days |
| AWS Budgets (optional) | Email when monthly spend is forecast to pass the budget |

Infrastructure code: [`infra/terraform`](../infra/terraform). Container files: [`backend/Dockerfile`](../backend/Dockerfile),
[`frontend/Dockerfile`](../frontend/Dockerfile), [`frontend/nginx.conf`](../frontend/nginx.conf),
[`deploy/`](../deploy). Pipelines: [`.github/workflows`](../.github/workflows).

## One-time setup

### 1. MongoDB Atlas (free)
1. Create a free account at mongodb.com/atlas and a **free M0 cluster** on **AWS, region Oregon (us-west-2)**.
2. Database Access: add a database user with a password.
3. Network Access: add `0.0.0.0/0` (or, after step 3, only the Elastic IP that Terraform prints).
4. Connect → Drivers: copy the connection string and add the database name `shopcloud` before the `?`:
   `mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/shopcloud?retryWrites=true&w=majority`

### 2. Sign in to AWS on your PC
Sign in with your AWS console account (opens the browser; no access keys are created or stored):
```powershell
aws login --profile shopcloud --region us-west-2
aws sts get-caller-identity --profile shopcloud
```
Terraform uses these credentials through the environment, e.g. in Git Bash:
`eval "$(aws configure export-credentials --profile shopcloud --region us-west-2 --format env)"`

### 3. Create the infrastructure
```powershell
cd infra/terraform
copy terraform.tfvars.example terraform.tfvars   # optional: mongo_uri and demo passwords
terraform init
terraform plan
terraform apply
```
Terraform prints `app_url`, `github_deploy_role_arn` and `aws_region`. Wait about 3 minutes for the server's first
boot (it installs Docker).

Every value in `terraform.tfvars` is optional:
- Without `mongo_uri`, set the Atlas connection string later in **Systems Manager → Parameter Store →
  `/shopcloud/prod/MONGO_URI`** (SecureString). Terraform never overwrites secrets changed there.
- Without demo passwords, Terraform generates random ones; read them in Parameter Store under `/shopcloud/prod/SEED_*`.

Then add the server's Elastic IP (`app_url`) to Atlas **Network Access** as `<ip>/32`.

### 4. Connect GitHub to AWS
Nothing to set up: [`deploy.yml`](../.github/workflows/deploy.yml) assumes the role `shopcloud-github-deploy` in this
account (a repository variable `AWS_ROLE_ARN`, and `AWS_REGION`, override it for another account). No AWS keys are
stored in GitHub: the workflow gets temporary credentials through OIDC, and only the `main` branch of this repository
can assume the role.

### 5. First deploy
Push to `main` (or **Actions → Deploy to AWS → Run workflow**). On an empty database the deploy loads the demo
catalogue, users and orders by itself. Open the `app_url` and sign in with the seed emails and the passwords from
Parameter Store. To reset the demo data later, run the workflow with **Reload the demo data** ticked.

## Everyday use
- Push to `main` → tests, build, deploy. A failing test stops the deploy.
- Pull requests and other branches run CI only.
- Roll back: re-run an earlier successful **Deploy to AWS** run (each image is tagged with its commit SHA).
- Logs: CloudWatch → Log groups → `/shopcloud/prod` (streams `api` and `web`).
- Shell on the server: EC2 → instance `shopcloud-app` → Connect → Session Manager.

## Cost
Within the AWS free tier: about **$0/month** for EC2 t3.micro, 20 GB disk, ECR and CloudWatch at this size. One
Elastic IP attached to a running instance is charged by AWS at about **$3.60/month** (public IPv4). After the free
tier, expect roughly **$10–12/month**. MongoDB Atlas M0 is free.

## Tear down
```powershell
cd infra/terraform
terraform destroy
```
This deletes everything Terraform created, including the ECR images. The Atlas cluster is separate.

## Not included yet
- HTTPS: needs a domain name. Point the domain at the Elastic IP and add Certbot to the web container, or put
  CloudFront in front.
- Product photos uploaded by the admin live on the server's disk (Docker volume). Moving them to S3 would let the
  server be replaced without losing them.
