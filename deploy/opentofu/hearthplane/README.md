# CentralBank on Hearthplane with OpenTofu

Run the modular reference MVP in a dedicated Ubuntu amd64 VM managed by Hearthplane's OpenTofu provider **0.7.0**. The VM runs the ledger, gateway and operator dashboard as the unprivileged `centralbank` user. It uses 4 vCPUs, 8 GiB RAM and a 40 GiB disk; host admission reserves an 80 GiB disk budget for the image, copies and build. The isolated project subnet is `10.244.92.0/24`. This recipe defines one lab per host; do not apply another workspace with the same network and resource names. If that subnet overlaps an existing project, LAN or VPN, use a separate host or review a private module copy with coordinated subnet/address changes before planning.

This is a development lab with public Anvil accounts and demonstration institution identities. It is not production financial infrastructure. RPC, gateway and dashboard listen only on guest loopback. Access the dashboard through SSH; never forward them to a LAN or public interface.

## Deploy

Build the current Hearthplane provider/tools, start the portal as your ordinary desktop user using the direct QEMU backend, and open **Cloud Shell → CentralBank institutional reference lab**. Cloud Shell supplies the provider mirror, owner session, an administrator SSH keypair and a checksum-pinned Ubuntu image. Select `kvm` on a qualified Linux host, `whpx` on a qualified Windows host, or `tcg` for software emulation in `terraform.tfvars`:

```hcl
accelerator = "tcg"
```

```sh
tofu init
tofu validate
tofu plan -out=centralbank.plan
tofu apply centralbank.plan
tofu output
tofu plan -detailed-exitcode
```

Keep the workspace, SSH key, lockfile and state private. The provider session comes from Cloud Shell environment variables, not HCL. No real keys or operator credentials are inputs. Installation requires outbound HTTPS to GitHub, Ubuntu package repositories, nodejs.org, the npm registry and Solidity compiler distribution. The running lab uses local services and checked-in reference parameters. Initial source builds can take longer with software emulation.

The sample pins both this module and the deployed source to a reviewed full CentralBank commit. Retained research-only ledger environments are unsupported; create a fresh VM for the modular cutover instead of reusing old contract addresses or snapshots. Source or image changes require VM replacement, which `prevent_destroy` blocks. Use a separate workspace and host for upgrades with this fixed-name recipe; do not remove the protection to upgrade a populated ledger. The resource names and subnet intentionally describe one lab per workspace/host.

For a standalone workspace, configure `provider "hearthplane" {}` and use this directory as a module. Set `source_revision` to the same full commit as the module's Git `ref`, plus `ssh_public_key`, `image_url`, `image_sha256` and `accelerator`. Use Hearthplane's prepared OpenTofu and local provider mirror; the provider is not claimed to be published in the public registry.

## Open the dashboard

Use the `ssh_host` and `ssh_port` outputs to make a local-only tunnel with the Cloud Shell key. The administrator username is `labuser`:

```sh
ssh -i ./id_ed25519 -p SSH_PORT -o ExitOnForwardFailure=yes -N -L 127.0.0.1:8080:127.0.0.1:8080 labuser@SSH_HOST
```

Verify the guest's SSH host identity before accepting a new host key. Open `http://127.0.0.1:8080` and use the lab-only ECB API key `demo-ecb-key` as described in the [dashboard guide](../../../dashboard/README.md). Do not reuse this demonstration identity elsewhere. For scripts through the tunnel, the API base is `http://127.0.0.1:8080/api/v1`.

## Restart, inspect and retain data

If apply fails before producing SSH outputs, open this VM’s **Connect** console in Hearthplane to inspect it. Keep the disk/state and do not rerun the installer against retained lab data.

Inside this dedicated guest:

```sh
sudo systemctl status centralbank-lab.target centralbank-ledger centralbank-initialize centralbank-api centralbank-web
sudo journalctl -u centralbank-ledger -u centralbank-initialize -u centralbank-api -u centralbank-web
sudo systemctl restart centralbank-lab.target
```

`/var/lib/centralbank-lab` retains the Anvil snapshot, initialization markers, generated API environment and audit logs. The ledger dumps state every second and on graceful shutdown. Subsequent boots require its nonempty snapshot, and initialization verifies all deployed ledger, policy, registry and controller contracts before starting the gateway. An interrupted first deployment retains a pending marker and fails rather than broadcasting another deployment. Missing, malformed or inconsistent retained state requires explicit recovery; do not delete markers to make the lab start.

For a consistent cold backup, stop `centralbank-lab.target` first, confirm its services are inactive and the snapshot exists, then preserve the entire VM through Hearthplane's stopped-VM disk workflow. Keep the infrastructure workspace and original guest/SSH identity with a protected independent backup. A snapshot interval is not durable transaction storage; crashes can lose recent changes, and API idempotency/key/replay state remains process-local. Restoring a disk does not establish distributed or production recovery.

The VM is protected against automatic destroy/replacement while its resource declaration remains present. Removing the entire module from configuration also removes that protection. To deliberately destroy a disposable lab, shut it down, copy the pinned module into a private local directory, change only the wrapper module source to that directory and run `tofu init`. Keep the module/resource names and state unchanged. Explicitly remove the copied VM resource’s `prevent_destroy` protection, inspect a saved destroy plan, then apply it. This deletes its VM-owned disk and all lab data. If readiness prevents a destroy plan, `tofu plan -destroy -refresh=false` skips the unavailable health check; inspect every deletion before applying. Never remove state to conceal a failed operation or delete unrelated Hearthplane resources.

## Acceptance requirements

| ID | Testable requirement | Check |
| --- | --- | --- |
| CB-HP-01 | The plan SHALL select provider0.7.0, a full source commit and checksum-pinned Ubuntu image. | `tofu init`, `validate`, inspect saved plan. |
| CB-HP-02 | Apply SHALL create only an owned network, subnet and dedicated VM after host admission. | Compare initial/final Hearthplane inventory and state IDs. |
| CB-HP-03 | Readiness SHALL require completed cloud-init and a successful gateway/ledger HTTP response. | `ready=true`; `/api/v1/health/ready` through the tunnel. |
| CB-HP-04 | Services SHALL run unprivileged and listen only on guest loopback. | Guest `ps`, `ss -lntp`; project address ports3000/8080/8545 unreachable. |
| CB-HP-05 | The dashboard SHALL serve the SPA and proxy authenticated API operations. | Dashboard login; unauthenticated `/auth/me` returns401; authenticated identity and contract supply read succeed. |
| CB-HP-06 | A second plan SHALL return no changes. | `tofu plan -detailed-exitcode` returns0. |
| CB-HP-07 | Graceful restart SHALL retain contract addresses and token supply without redeploying. | Record supply/addresses, restart target, compare. |
| CB-HP-08 | Missing snapshots, missing contracts and uncertain deployment SHALL fail closed. | `runtime/tests/test_runtime.py`; repeat on a separate disposable cold copy for native qualification. |
| CB-HP-09 | Source/image drift and destroy SHALL be blocked while protection is set. | Saved replacement/destroy plan rejected; state/data retained. |
| CB-HP-10 | HCL/state SHALL exclude owner session credentials and guest-generated JWT secrets. | Inspect state locally without printing sensitive values; private SSH keys stay outside HCL/state. |

Run source regressions with `python3 runtime/tests/test_runtime.py` using Node22+ in PATH, and `bash -n install.sh runtime/ledger.sh runtime/initialize.sh`. These stub-backed state-transition tests do not substitute for the VM acceptance cases. Linux and Windows host deployments/recovery require separate results. The general [MVP requirements](../../../docs/mvp-requirements.md) remain the application acceptance baseline.
