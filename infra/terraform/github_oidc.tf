# GitHub Actions signs in to AWS with short-lived OIDC tokens: no AWS keys are stored in GitHub.
resource "aws_iam_openid_connect_provider" "github" {
  count           = var.existing_github_oidc_provider_arn == "" ? 1 : 0
  url             = "https://token.actions.githubusercontent.com"
  client_id_list  = ["sts.amazonaws.com"]
  thumbprint_list = ["6938fd4d98bab03faadb97b34396831e3780aea1", "1c58a3a8518e8759bf075b76b750d4f2df264fcd"]
}

locals {
  github_oidc_arn = var.existing_github_oidc_provider_arn != "" ? var.existing_github_oidc_provider_arn : aws_iam_openid_connect_provider.github[0].arn
}

resource "aws_iam_role" "github_deploy" {
  name = "shopcloud-github-deploy"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Federated = local.github_oidc_arn }
      Action    = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          # The deploy job runs in the "production" environment, which sets the token's subject.
          # GitHub subjects now carry the owner and repository IDs (owner@id/repo@id), which survive
          # renames; the name-only forms are kept for older-style tokens.
          "token.actions.githubusercontent.com:sub" = [
            "repo:${var.github_repository_with_ids}:environment:production",
            "repo:${var.github_repository_with_ids}:ref:refs/heads/${var.github_branch}",
            "repo:${var.github_repository}:environment:production",
            "repo:${var.github_repository}:ref:refs/heads/${var.github_branch}"
          ]
        }
      }
    }]
  })
}

resource "aws_iam_role_policy" "github_deploy" {
  name = "shopcloud-deploy"
  role = aws_iam_role.github_deploy.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Sid = "EcrLogin", Effect = "Allow", Action = "ecr:GetAuthorizationToken", Resource = "*" },
      {
        Sid    = "EcrPush"
        Effect = "Allow"
        Action = [
          "ecr:BatchCheckLayerAvailability", "ecr:InitiateLayerUpload", "ecr:UploadLayerPart",
          "ecr:CompleteLayerUpload", "ecr:PutImage", "ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer"
        ]
        Resource = [for r in aws_ecr_repository.app : r.arn]
      },
      { Sid = "FindServer", Effect = "Allow", Action = "ec2:DescribeInstances", Resource = "*" },
      {
        Sid    = "RunDeployOnServer"
        Effect = "Allow"
        Action = "ssm:SendCommand"
        Resource = [
          aws_instance.app.arn,
          "arn:aws:ssm:${var.region}::document/AWS-RunShellScript"
        ]
      },
      { Sid = "ReadDeployResult", Effect = "Allow", Action = ["ssm:GetCommandInvocation", "ssm:ListCommandInvocations"], Resource = "*" }
    ]
  })
}
