// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../src/GovernedPermissioning.sol";
import "../src/Permissioning.sol";
import "../src/WalletRegistry.sol";
import "../src/ConditionalPayments.sol";
import "../src/v2/TokenLedgerV2.sol";
import "../src/v2/HoldingLimitPolicyV2.sol";
import "../src/v2/CompositeTransferPolicyV2.sol";
import "../src/v2/SanctionsPolicyV2.sol";
import "../src/v2/EmergencyPolicyV2.sol";
import "../src/v2/MintBurnControllerV2.sol";
import "../src/v2/EscrowControllerV2.sol";
import "../src/v2/WaterfallControllerV2.sol";
import "../src/v2/MigrationControllerV2.sol";

/**
 * @title DeployCentralBankV2
 * @notice Deploys and wires the modular Protocol v2 stack.
 * @dev Profile knobs come from env for eurosystem-reference style lab deployments.
 *      TokenLedgerV2 governance is immutable; GOVERNANCE_ADDRESS must equal deployer.
 */
contract DeployCentralBankV2 is Script {
    struct DeploymentConfig {
        address governance;
        address secondAdmin;
        address mintAuthority;
        address burnAuthority;
        address policyAuthority;
        address sanctionsAuthority;
        address emergencyAuthority;
        address escrowAuthority;
        address waterfallOperator;
        uint256 maxSupply;
        uint256 maxMintPerOperation;
        uint256 maxBurnPerOperation;
        bool deployGovernedPermissioning;
        bool deployMigration;
        bytes32 migrationSnapshotId;
        bytes32 migrationManifestHash;
        bytes32 migrationBalanceRoot;
        uint256 migrationExpectedTotal;
        uint256 migrationClaimDeadline;
    }

    Permissioning public permissioning;
    WalletRegistry public walletRegistry;
    ConditionalPayments public conditionalPayments;
    TokenLedgerV2 public ledger;
    HoldingLimitPolicyV2 public holdingLimitPolicy;
    SanctionsPolicyV2 public sanctionsPolicy;
    EmergencyPolicyV2 public emergencyPolicy;
    CompositeTransferPolicyV2 public compositePolicy;
    MintBurnControllerV2 public mintBurnController;
    EscrowControllerV2 public escrowController;
    WaterfallControllerV2 public waterfallController;
    MigrationControllerV2 public migrationController;
    GovernedPermissioning public governedPermissioning;

    function run() external virtual {
        DeploymentConfig memory config = loadConfig();
        uint256 deployerPrivateKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        require(config.governance == deployer, "GOVERNANCE_ADDRESS must equal deployer");
        require(config.emergencyAuthority != config.governance, "emergency authority must differ from governance");
        if (config.deployMigration) {
            require(config.migrationClaimDeadline > block.timestamp, "migration deadline must be future");
        }

        vm.startBroadcast(deployerPrivateKey);
        _deployAndWire(config);
        vm.stopBroadcast();
        _printSummary(config);
    }

    function loadConfig() public view returns (DeploymentConfig memory config) {
        require(
            vm.envOr("ENABLE_HOLDING_LIMITS", true) && vm.envOr("ENABLE_SANCTIONS", true)
                && vm.envOr("ENABLE_EMERGENCY", true) && vm.envOr("ENABLE_WATERFALL", true),
            "core modules cannot be disabled"
        );
        address governance = vm.envOr("GOVERNANCE_ADDRESS", vm.envOr("ADMIN_ADDRESS", msg.sender));
        address secondAdmin = vm.envOr("SECOND_ADMIN_ADDRESS", address(0));

        config = DeploymentConfig({
            governance: governance,
            secondAdmin: secondAdmin,
            mintAuthority: vm.envOr("MINT_AUTHORITY_ADDRESS", vm.envOr("ISSUER_ADDRESS", governance)),
            burnAuthority: vm.envOr("BURN_AUTHORITY_ADDRESS", vm.envOr("ISSUER_ADDRESS", governance)),
            policyAuthority: vm.envOr("POLICY_AUTHORITY_ADDRESS", governance),
            sanctionsAuthority: vm.envOr("SANCTIONS_AUTHORITY_ADDRESS", vm.envOr("CENTRAL_BANK_ADDRESS", governance)),
            emergencyAuthority: vm.envOr("EMERGENCY_AUTHORITY_ADDRESS", vm.envOr("CENTRAL_BANK_ADDRESS", governance)),
            escrowAuthority: vm.envOr("ESCROW_AUTHORITY_ADDRESS", vm.envOr("CENTRAL_BANK_ADDRESS", governance)),
            waterfallOperator: vm.envOr("WATERFALL_OPERATOR_ADDRESS", governance),
            maxSupply: vm.envOr("MAX_SUPPLY", uint256(100_000_000_000)),
            maxMintPerOperation: vm.envOr("MAX_MINT_PER_OPERATION", uint256(1_000_000_000)),
            maxBurnPerOperation: vm.envOr("MAX_BURN_PER_OPERATION", uint256(1_000_000_000)),
            deployGovernedPermissioning: secondAdmin != address(0),
            deployMigration: vm.envOr("DEPLOY_MIGRATION", false),
            migrationSnapshotId: vm.envOr("MIGRATION_SNAPSHOT_ID", bytes32(0)),
            migrationManifestHash: vm.envOr("MIGRATION_MANIFEST_HASH", bytes32(0)),
            migrationBalanceRoot: vm.envOr("MIGRATION_BALANCE_ROOT", bytes32(0)),
            migrationExpectedTotal: vm.envOr("MIGRATION_EXPECTED_TOTAL", uint256(0)),
            migrationClaimDeadline: vm.envOr("MIGRATION_CLAIM_DEADLINE", uint256(0))
        });
    }

    function _deployAndWire(DeploymentConfig memory config) internal {
        if (config.deployGovernedPermissioning) {
            governedPermissioning = new GovernedPermissioning(config.governance, config.secondAdmin);
        }

        permissioning = new Permissioning(config.governance);
        walletRegistry = new WalletRegistry(address(permissioning));
        permissioning.grantRole(permissioning.REGISTRAR_ROLE(), config.governance);
        permissioning.grantRole(permissioning.ORACLE_ROLE(), config.governance);
        ledger = new TokenLedgerV2(config.governance);
        conditionalPayments = new ConditionalPayments(address(ledger), address(permissioning));

        mintBurnController = new MintBurnControllerV2(
            address(ledger),
            config.governance,
            config.mintAuthority,
            config.burnAuthority,
            config.maxSupply,
            config.maxMintPerOperation,
            config.maxBurnPerOperation
        );
        escrowController = new EscrowControllerV2(address(ledger), config.escrowAuthority);

        ledger.setControllerCapabilities(
            address(mintBurnController), ledger.CAPABILITY_MINT() | ledger.CAPABILITY_BURN()
        );
        ledger.setControllerCapabilities(address(escrowController), ledger.CAPABILITY_MOVE() | ledger.CAPABILITY_BURN());

        compositePolicy = new CompositeTransferPolicyV2(config.governance);
        emergencyPolicy = new EmergencyPolicyV2(config.governance, config.emergencyAuthority);
        ledger.setIssuancePolicy(address(emergencyPolicy));
        sanctionsPolicy = new SanctionsPolicyV2(config.governance, config.sanctionsAuthority);
        holdingLimitPolicy = new HoldingLimitPolicyV2(
            address(ledger), config.governance, config.policyAuthority, address(walletRegistry)
        );
        address[] memory policies = new address[](3);
        policies[0] = address(emergencyPolicy);
        policies[1] = address(sanctionsPolicy);
        policies[2] = address(holdingLimitPolicy);
        compositePolicy.replacePolicies(policies);
        ledger.setTransferPolicy(address(compositePolicy));

        permissioning.grantRole(permissioning.REGISTRAR_ROLE(), address(holdingLimitPolicy));
        holdingLimitPolicy.setExempt(address(escrowController), true);
        holdingLimitPolicy.setExempt(address(conditionalPayments), true);
        walletRegistry.registerWallet(
            address(conditionalPayments), IWalletRegistry.WalletType.PSP, address(0), keccak256("conditional-system")
        );
        walletRegistry.registerWallet(
            address(escrowController), IWalletRegistry.WalletType.PSP, address(0), keccak256("legal-escrow-system")
        );
        waterfallController = new WaterfallControllerV2(
            address(ledger), address(holdingLimitPolicy), config.governance, config.waterfallOperator
        );
        ledger.setControllerCapabilities(address(waterfallController), ledger.CAPABILITY_MOVE());
        permissioning.grantRole(permissioning.REGISTRAR_ROLE(), address(waterfallController));
        ledger.setWaterfallRouter(address(waterfallController));

        if (config.deployMigration) {
            migrationController = new MigrationControllerV2(
                address(ledger),
                config.governance,
                config.migrationSnapshotId,
                config.migrationManifestHash,
                config.migrationBalanceRoot,
                config.migrationExpectedTotal,
                config.migrationClaimDeadline
            );
            ledger.setControllerCapabilities(address(migrationController), ledger.CAPABILITY_MINT());
        }
    }

    function _printSummary(DeploymentConfig memory config) internal view {
        console.log("=== CentralBank Protocol v2 Deployment Complete ===");
        console.log("  Profile intent:       eurosystem-reference (env-driven)");
        console.log("  Governance:           ", config.governance);
        console.log("  TokenLedgerV2:        ", address(ledger));
        console.log("  MintBurnController:   ", address(mintBurnController));
        console.log("  EscrowController:     ", address(escrowController));
        if (address(emergencyPolicy) != address(0)) {
            console.log("  EmergencyPolicy:      ", address(emergencyPolicy));
        }
        if (address(sanctionsPolicy) != address(0)) {
            console.log("  SanctionsPolicy:      ", address(sanctionsPolicy));
        }
        if (address(holdingLimitPolicy) != address(0)) {
            console.log("  HoldingLimitPolicy:   ", address(holdingLimitPolicy));
        }
        if (address(compositePolicy) != address(0)) {
            console.log("  CompositePolicy:      ", address(compositePolicy));
        }
        if (address(waterfallController) != address(0)) {
            console.log("  WaterfallController:  ", address(waterfallController));
        }
        if (address(migrationController) != address(0)) {
            console.log("  MigrationController:  ", address(migrationController));
        }
        if (address(governedPermissioning) != address(0)) {
            console.log("  GovernedPermissioning:", address(governedPermissioning));
        }
    }
}

/**
 * @title DeployLabEnvironmentV2
 * @notice Single-authority local/lab deployment for Protocol v2.
 */
contract DeployLabEnvironmentV2 is DeployCentralBankV2 {
    function run() external override {
        DeploymentConfig memory config = loadConfig();
        require(config.governance == msg.sender, "GOVERNANCE_ADDRESS must equal deployer");
        config.emergencyAuthority = vm.envOr("EMERGENCY_AUTHORITY_ADDRESS", 0x70997970C51812dc3A010C7d01b50e0d17dc79C8);
        require(config.emergencyAuthority != config.governance, "emergency authority must differ from governance");
        vm.startBroadcast();
        _deployAndWire(config);
        vm.stopBroadcast();

        console.log("export PERMISSIONING_ADDRESS=", address(permissioning));
        console.log("export WALLET_REGISTRY_ADDRESS=", address(walletRegistry));
        console.log("export CONDITIONAL_PAYMENTS_ADDRESS=", address(conditionalPayments));
        console.log("export TOKEN_LEDGER_ADDRESS=", address(ledger));
        console.log("export MINT_BURN_CONTROLLER_ADDRESS=", address(mintBurnController));
        console.log("export ESCROW_CONTROLLER_ADDRESS=", address(escrowController));
        if (address(emergencyPolicy) != address(0)) {
            console.log("export EMERGENCY_POLICY_ADDRESS=", address(emergencyPolicy));
            console.log("export EMERGENCY_AUTHORITY_ADDRESS=", config.emergencyAuthority);
        }
        if (address(sanctionsPolicy) != address(0)) {
            console.log("export SANCTIONS_POLICY_ADDRESS=", address(sanctionsPolicy));
        }
        if (address(holdingLimitPolicy) != address(0)) {
            console.log("export HOLDING_LIMIT_POLICY_ADDRESS=", address(holdingLimitPolicy));
        }
        if (address(compositePolicy) != address(0)) {
            console.log("export COMPOSITE_TRANSFER_POLICY_ADDRESS=", address(compositePolicy));
        }
        if (address(waterfallController) != address(0)) {
            console.log("export WATERFALL_CONTROLLER_ADDRESS=", address(waterfallController));
        }
        console.log("export GOVERNANCE_ADDRESS=", config.governance);
    }
}
