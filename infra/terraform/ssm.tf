data "aws_caller_identity" "current" {}

locals {
  param_path = "/shopcloud/prod/"
}

resource "random_password" "jwt" {
  length  = 64
  special = false
}

# Demo-login passwords: the ones in terraform.tfvars, or random ones.
resource "random_password" "seed" {
  for_each         = toset(["admin", "customer", "delivery"])
  length           = 14
  special          = true
  override_special = "@#%+"
  min_upper        = 1
  min_lower        = 1
  min_numeric      = 1
  min_special      = 1
}

# Runtime configuration for the API. deploy.sh turns these into the container's .env file.
locals {
  plain_params = {
    CLIENT_URL          = "http://${aws_eip.app.public_ip}"
    JWT_EXPIRES_IN      = "7d"
    SEED_ADMIN_EMAIL    = var.seed_admin_email
    SEED_CUSTOMER_EMAIL = var.seed_customer_email
    SEED_DELIVERY_EMAIL = var.seed_delivery_email
  }
  secret_params = {
    MONGO_URI              = var.mongo_uri != "" ? var.mongo_uri : "set-me-in-parameter-store"
    JWT_SECRET             = random_password.jwt.result
    SEED_ADMIN_PASSWORD    = var.seed_admin_password != "" ? var.seed_admin_password : random_password.seed["admin"].result
    SEED_CUSTOMER_PASSWORD = var.seed_customer_password != "" ? var.seed_customer_password : random_password.seed["customer"].result
    SEED_DELIVERY_PASSWORD = var.seed_delivery_password != "" ? var.seed_delivery_password : random_password.seed["delivery"].result
  }
}

resource "aws_ssm_parameter" "plain" {
  for_each = local.plain_params
  name     = "${local.param_path}${each.key}"
  type     = "String"
  value    = each.value
}

resource "aws_ssm_parameter" "secret" {
  for_each = nonsensitive(toset(keys(local.secret_params)))
  name     = "${local.param_path}${each.key}"
  type     = "SecureString"
  value    = local.secret_params[each.key]

  # Secrets can be changed in the AWS console (e.g. pasting the Atlas connection string);
  # Terraform keeps whatever is there instead of resetting it.
  lifecycle {
    ignore_changes = [value]
  }
}
