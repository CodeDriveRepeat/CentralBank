.PHONY: build test test-gas coverage fmt fmt-check clean anvil deploy-local deploy-lab deploy-int deploy-stg deploy-prd-dry-run
build:
	forge build --sizes
test:
	forge test -vvv
test-gas:
	forge test --gas-report
coverage:
	forge coverage
fmt:
	forge fmt
fmt-check:
	forge fmt --check
clean:
	forge clean
anvil:
	anvil --host 127.0.0.1 --chain-id 31337
# Lab deployment uses public local keys only; other environments require explicit credentials.
deploy-local:
	forge script script/DeployCentralBankV2.s.sol:DeployLabEnvironmentV2 --rpc-url http://127.0.0.1:8545 --broadcast -vvv
deploy-lab:
	@test -n "$(LAB_RPC_URL)" || (echo "LAB_RPC_URL required"; exit 1)
	forge script script/DeployCentralBankV2.s.sol:DeployCentralBankV2 --rpc-url "$(LAB_RPC_URL)" --broadcast -vvv
deploy-int:
	@test -n "$(INT_RPC_URL)" || (echo "INT_RPC_URL required"; exit 1)
	forge script script/DeployCentralBankV2.s.sol:DeployCentralBankV2 --rpc-url "$(INT_RPC_URL)" --broadcast -vvv
deploy-stg:
	@test -n "$(STG_RPC_URL)" || (echo "STG_RPC_URL required"; exit 1)
	forge script script/DeployCentralBankV2.s.sol:DeployCentralBankV2 --rpc-url "$(STG_RPC_URL)" --broadcast -vvv
deploy-prd-dry-run:
	@test -n "$(PRD_RPC_URL)" || (echo "PRD_RPC_URL required"; exit 1)
	forge script script/DeployCentralBankV2.s.sol:DeployCentralBankV2 --rpc-url "$(PRD_RPC_URL)" -vvv
