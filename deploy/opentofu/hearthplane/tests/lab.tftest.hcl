mock_provider "hearthplane" {}

variables {
  source_revision = "2fd085f3e681e32265533936f9a2cd2015156933"
  ssh_public_key  = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIFIXTUREONLY"
  image_url       = "https://cloud-images.ubuntu.com/minimal/releases/noble/release-20261211/ubuntu-24.04-minimal-cloudimg-amd64.img"
  image_sha256    = "998917f30f02a11770923b651ee0b8526b54096b375981b4b3d1fbf232e59b60"
}
run "private_lab_plan" {
  command = plan
  assert {
    condition     = hearthplane_vm.lab.running && hearthplane_vm.lab.cpu == 4 && hearthplane_vm.lab.ram_mib == 8192
    error_message = "The reference lab must start with the declared build/runtime capacity."
  }
  assert {
    condition     = hearthplane_subnet.lab.mode == "isolated" && data.hearthplane_guest.lab.http_url == "http://127.0.0.1:8080/api/v1/health/ready"
    error_message = "Use the isolated subnet and gateway readiness rather than public ingress or a process-only probe."
  }
  assert {
    condition     = strcontains(join("\n", hearthplane_vm.lab.cloud_init.commands), var.source_revision)
    error_message = "Guest provisioning must use the reviewed source pin."
  }
}
run "reject_moving_source" {
  command = plan
  variables { source_revision = "main" }
  expect_failures = [var.source_revision]
}
