terraform {
  required_version = ">= 1.6"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.70"
    }
    random = {
      source  = "hashicorp/random"
      version = ">= 3.6"
    }
  }

  # State is kept locally (terraform.tfstate, git-ignored). For a team, move it to S3:
  # backend "s3" { bucket = "<your-state-bucket>", key = "shopcloud/terraform.tfstate", region = "us-west-2" }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project     = "ShopCloud"
      Environment = "prod"
      ManagedBy   = "Terraform"
    }
  }
}
