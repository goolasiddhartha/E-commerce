variable "region" {
  description = "AWS region to deploy into."
  type        = string
  default     = "us-west-2"
}

variable "instance_type" {
  description = "EC2 instance size. t3.micro is free-tier eligible."
  type        = string
  default     = "t3.micro"
}

variable "github_repository" {
  description = "GitHub repository (owner/name) allowed to deploy through OIDC."
  type        = string
  default     = "goolasiddhartha/E-commerce"
}

variable "github_repository_with_ids" {
  description = "The repository as GitHub OIDC subjects name it: owner@ownerId/repo@repoId (see the 'OIDC identity' notice in a deploy run)."
  type        = string
  default     = "goolasiddhartha@158491238/E-commerce@1507368583"
}

variable "github_branch" {
  description = "Only workflows running on this branch may deploy."
  type        = string
  default     = "main"
}

variable "existing_github_oidc_provider_arn" {
  description = "Set this if the AWS account already has the GitHub OIDC provider (token.actions.githubusercontent.com); leave empty to create it."
  type        = string
  default     = ""
}

variable "mongo_uri" {
  description = "MongoDB Atlas connection string with the database name (.../shopcloud?retryWrites=true&w=majority). Can be left empty and set later in SSM Parameter Store (/shopcloud/prod/MONGO_URI): Terraform never overwrites a value changed there."
  type        = string
  sensitive   = true
  default     = ""
}

variable "seed_admin_email" {
  type    = string
  default = "admin@shopcloud.test"
}

variable "seed_admin_password" {
  description = "Leave empty to generate a random password (readable in SSM Parameter Store)."
  type        = string
  sensitive   = true
  default     = ""
}

variable "seed_customer_email" {
  type    = string
  default = "jane@shopcloud.test"
}

variable "seed_customer_password" {
  description = "Leave empty to generate a random password (readable in SSM Parameter Store)."
  type        = string
  sensitive   = true
  default     = ""
}

variable "seed_delivery_email" {
  type    = string
  default = "ravi@shopcloud.test"
}

variable "seed_delivery_password" {
  description = "Leave empty to generate a random password (readable in SSM Parameter Store)."
  type        = string
  sensitive   = true
  default     = ""
}

variable "budget_alert_email" {
  description = "Email for a monthly cost alert (AWS Budgets). Leave empty to skip."
  type        = string
  default     = ""
}

variable "monthly_budget_usd" {
  type    = number
  default = 10
}
