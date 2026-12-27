terraform {
  required_version = ">= 1.13.13, < 2.0.0"
  required_providers {
    hearthplane = {
      source  = "codedriverepeat/hearthplane"
      version = "0.7.0"
    }
  }
}
variable "source_revision" {
  type        = string
  description = "Reviewed full CentralBank Git commit to fetch and run."
  validation {
    condition     = can(regex("^[0-9a-f]{40}$", var.source_revision))
    error_message = "Supply a full lowercase 40-character Git commit."
  }
}
variable "ssh_public_key" {
  type        = string
  description = "Administrator public key. Private keys stay on the host, outside state."
}
variable "image_url" {
  type        = string
  description = "Dated official Ubuntu Minimal amd64 QCOW2 URL pinned by Hearthplane Cloud Shell."
}
variable "image_sha256" {
  type        = string
  description = "Official SHA-256 of the selected Ubuntu image."
}
variable "accelerator" {
  type    = string
  default = "tcg"
}
data "hearthplane_host" "lab" {
  vms = [{ name = "centralbank-lab", cpu = 4, ram_mib = 8192, disk_gib = 80 }]
}
resource "hearthplane_vnet" "lab" {
  depends_on = [data.hearthplane_host.lab]
  name       = "CentralBankLab"
  cidr       = "10.244.92.0/24"
}
resource "hearthplane_subnet" "lab" {
  name    = "CentralBankLab"
  cidr    = "10.244.92.0/24"
  mode    = "isolated"
  vnet_id = hearthplane_vnet.lab.id
}
resource "hearthplane_vm" "lab" {
  name         = "centralbank-lab"
  cpu          = 4
  ram_mib      = 8192
  disk_gib     = 40
  network_id   = hearthplane_subnet.lab.network_id
  accelerator  = var.accelerator
  image_url    = var.image_url
  image_sha256 = var.image_sha256
  ipv4_address = "10.244.92.30"
  running      = true
  cloud_init = {
    hostname       = "centralbank-lab"
    ssh_public_key = var.ssh_public_key
    packages       = ["ca-certificates", "curl", "git", "xz-utils"]
    commands = [
      "git init /opt/centralbank",
      "git -C /opt/centralbank remote add origin https://github.com/CodeDriveRepeat/CentralBank.git",
      "git -C /opt/centralbank fetch --depth=1 origin ${var.source_revision}",
      "git -C /opt/centralbank checkout --detach FETCH_HEAD",
      "test \"$(git -C /opt/centralbank rev-parse HEAD)\" = '${var.source_revision}'",
      "bash /opt/centralbank/deploy/opentofu/hearthplane/install.sh '${var.source_revision}'"
    ]
  }
  lifecycle { prevent_destroy = true }
}
data "hearthplane_guest" "lab" {
  vm_id           = hearthplane_vm.lab.id
  timeout_seconds = 1800
  http_url        = "http://127.0.0.1:8080/api/v1/health/ready"
  http_contains   = "\"status\":\"ready\""
}
output "vm_id" { value = hearthplane_vm.lab.id }
output "private_address" { value = data.hearthplane_guest.lab.address }
output "source_revision" { value = var.source_revision }
output "ready" { value = data.hearthplane_guest.lab.ready }
output "ssh_host" { value = data.hearthplane_guest.lab.ssh_host }
output "ssh_port" { value = data.hearthplane_guest.lab.ssh_port }
output "dashboard_url" {
  value       = "http://127.0.0.1:8080"
  description = "Guest loopback. Forward it through the returned SSH endpoint before opening it."
}
