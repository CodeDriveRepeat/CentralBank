// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
import "forge-std/Test.sol";
import "../src/Permissioning.sol";
import "../src/WalletRegistry.sol";
import "../src/ConditionalPayments.sol";
import "../src/v2/TokenLedgerV2.sol";
import "../src/v2/MintBurnControllerV2.sol";
import "../src/v2/EscrowControllerV2.sol";
import "../src/v2/HoldingLimitPolicyV2.sol";
import "../src/v2/WaterfallControllerV2.sol";
import "../src/v2/EmergencyPolicyV2.sol";
import "../src/v2/SanctionsPolicyV2.sol";
import "../src/v2/CompositeTransferPolicyV2.sol";

contract ModularIntegrationTest is Test {
    Permissioning permissioning;
    WalletRegistry registry;
    TokenLedgerV2 ledger;
    MintBurnControllerV2 issuance;
    EscrowControllerV2 escrow;
    HoldingLimitPolicyV2 holding;
    WaterfallControllerV2 waterfall;
    EmergencyPolicyV2 emergency;
    SanctionsPolicyV2 sanctions;
    ConditionalPayments payments;
    address issuer = makeAddr("issuer");
    address emergencyPeer = makeAddr("emergency-peer");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address bank = makeAddr("bank");
    address merchant = makeAddr("merchant");

    function setUp() public {
        permissioning = new Permissioning(address(this));
        registry = new WalletRegistry(address(permissioning));
        permissioning.grantRole(permissioning.REGISTRAR_ROLE(), address(this));
        ledger = new TokenLedgerV2(address(this));
        issuance = new MintBurnControllerV2(
            address(ledger), address(this), issuer, issuer, 10_000_000, 1_000_000, 1_000_000
        );
        escrow = new EscrowControllerV2(address(ledger), address(this));
        payments = new ConditionalPayments(address(ledger), address(permissioning));
        holding = new HoldingLimitPolicyV2(address(ledger), address(this), address(this), address(registry));
        waterfall = new WaterfallControllerV2(address(ledger), address(holding), address(this), address(this));
        emergency = new EmergencyPolicyV2(address(this), emergencyPeer);
        ledger.setIssuancePolicy(address(emergency));
        sanctions = new SanctionsPolicyV2(address(this), address(this));
        CompositeTransferPolicyV2 composite = new CompositeTransferPolicyV2(address(this));
        address[] memory policies = new address[](3);
        policies[0] = address(emergency);
        policies[1] = address(sanctions);
        policies[2] = address(holding);
        composite.replacePolicies(policies);
        ledger.setTransferPolicy(address(composite));
        ledger.setControllerCapabilities(address(issuance), ledger.CAPABILITY_MINT() | ledger.CAPABILITY_BURN());
        ledger.setControllerCapabilities(address(escrow), ledger.CAPABILITY_MOVE() | ledger.CAPABILITY_BURN());
        ledger.setControllerCapabilities(address(waterfall), ledger.CAPABILITY_MOVE());
        ledger.setWaterfallRouter(address(waterfall));
        permissioning.grantRole(permissioning.REGISTRAR_ROLE(), address(holding));
        permissioning.grantRole(permissioning.REGISTRAR_ROLE(), address(waterfall));
        registry.registerWallet(bank, IWalletRegistry.WalletType.BANK, address(0), keccak256("bank"));
        registry.registerWallet(alice, IWalletRegistry.WalletType.INDIVIDUAL, bank, keccak256("alice"));
        registry.registerWallet(bob, IWalletRegistry.WalletType.INDIVIDUAL, bank, keccak256("bob"));
        registry.registerWallet(merchant, IWalletRegistry.WalletType.MERCHANT, bank, keccak256("merchant"));
        registry.registerWallet(address(payments), IWalletRegistry.WalletType.PSP, address(0), keccak256("payments"));
        registry.registerWallet(address(escrow), IWalletRegistry.WalletType.PSP, address(0), keccak256("escrow"));
        holding.setExempt(address(escrow), true);
        holding.setExempt(address(payments), true);
    }

    function fund(address wallet, uint256 amount, bytes32 key) internal {
        vm.prank(issuer);
        issuance.mint(wallet, amount, keccak256("funding"), key);
    }

    function test_GenericIdentityAndDedicatedAuthorities() public {
        assertEq(ledger.symbol(), "CBDT");
        assertEq(ledger.name(), "Central Bank Digital Token");
        assertEq(ledger.decimals(), 2);
        fund(alice, 10_000, keccak256("mint"));
        vm.prank(issuer);
        issuance.burn(alice, 2500, keccak256("redemption"), keccak256("burn"));
        vm.prank(alice);
        vm.expectRevert(MintBurnControllerV2.Unauthorized.selector);
        issuance.mint(alice, 1, keccak256("bad"), keccak256("badmint"));
        vm.prank(alice);
        vm.expectRevert(MintBurnControllerV2.Unauthorized.selector);
        issuance.burn(alice, 1, keccak256("bad"), keccak256("badburn"));
        assertEq(ledger.totalSupply(), 7500);
        assertEq(ledger.balanceOf(alice), 7500);
    }

    function test_TransfersAndAllowancePreservePayerCustody() public {
        fund(alice, 20_000, keccak256("allowance-fund"));
        vm.prank(alice);
        ledger.approve(bob, 2500);
        vm.prank(bob);
        ledger.transferFrom(alice, merchant, 2500);
        vm.prank(alice);
        ledger.transfer(bob, 5000);
        assertEq(ledger.balanceOf(alice), 12_500);
        assertEq(ledger.balanceOf(merchant), 2500);
        assertEq(ledger.balanceOf(bob), 5000);
        assertEq(ledger.allowance(alice, bob), 0);
        assertEq(ledger.balanceOf(address(this)), 0);
    }

    function test_AutomaticWaterfallAndRegistryCustomLimitsShareOneSource() public {
        fund(alice, 500_000, keccak256("auto-fund"));
        vm.prank(alice);
        ledger.transfer(bob, 330_000);
        assertEq(ledger.balanceOf(bob), 300_000);
        assertEq(ledger.balanceOf(bank), 30_000);
        registry.setCustomLimit(bob, 1000);
        assertEq(holding.holdingLimits(bob), 1000);
        waterfall.executeOverflowSweep(bob, keccak256("sweep"));
        assertEq(ledger.balanceOf(bob), 1000);
        assertEq(ledger.balanceOf(bank), 329_000);
        registry.setCustomLimit(bob, 2000);
        waterfall.executeReverseWaterfall(bob, 5000, keccak256("reverse"));
        assertEq(ledger.balanceOf(bob), 2000);
        assertEq(ledger.balanceOf(bank), 328_000);
        assertEq(ledger.totalSupply(), 500_000);
    }

    function test_SelfTransferAtHoldingLimitDoesNotInventIncomingBalance() public {
        fund(alice, 300_000, keccak256("self-transfer"));
        vm.prank(alice);
        ledger.transfer(alice, 300_000);
        assertEq(ledger.balanceOf(alice), 300_000);
        assertEq(ledger.totalSupply(), 300_000);
    }

    function test_InvalidSettlementLinksRollbackEntireTransfer() public {
        fund(alice, 400_000, keccak256("invalid-links"));
        address[3] memory bad = [address(0), merchant, makeAddr("unregistered")];
        for (uint256 i; i < bad.length; i++) {
            registry.updateLinkedBankAccount(bob, bad[i]);
            vm.prank(alice);
            vm.expectRevert(WaterfallControllerV2.NoSettlementAccount.selector);
            ledger.transfer(bob, 330_000);
            assertEq(ledger.balanceOf(alice), 400_000);
            assertEq(ledger.balanceOf(bob), 0);
            assertEq(ledger.balanceOf(bad[i]), 0);
            assertEq(ledger.totalSupply(), 400_000);
        }
        registry.updateLinkedBankAccount(bob, bank);
        registry.deactivateWallet(bank, "inactive bank");
        vm.prank(alice);
        vm.expectRevert(WaterfallControllerV2.NoSettlementAccount.selector);
        ledger.transfer(bob, 330_000);
        assertEq(ledger.balanceOf(alice), 400_000);
        assertEq(ledger.balanceOf(bob), 0);
        assertEq(ledger.balanceOf(bank), 0);
    }

    function test_DeactivationBlocksBothSendingAndReceiving() public {
        fund(alice, 1000, keccak256("inactive"));
        registry.deactivateWallet(bob, "inactive");
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(HoldingLimitPolicyV2.WalletNotActive.selector, bob));
        ledger.transfer(bob, 100);
        registry.reactivateWallet(bob);
        registry.deactivateWallet(alice, "inactive");
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(HoldingLimitPolicyV2.WalletNotActive.selector, alice));
        ledger.transfer(bob, 100);
        assertEq(ledger.balanceOf(alice), 1000);
        assertEq(ledger.balanceOf(bob), 0);
        assertEq(ledger.totalSupply(), 1000);
    }

    function test_FreezePreservesBalancesAndEmergencyRequiresTwoActors() public {
        fund(alice, 10_000, keccak256("freeze"));
        sanctions.freezeAccount(alice, keccak256("case"));
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SanctionsPolicyV2.AccountIsFrozen.selector, alice));
        ledger.transfer(bob, 100);
        assertEq(ledger.balanceOf(alice), 10_000);
        assertEq(ledger.totalSupply(), 10_000);
        sanctions.unfreezeAccount(alice);
        vm.prank(emergencyPeer);
        emergency.pauseTransfers();
        vm.prank(alice);
        vm.expectRevert(EmergencyPolicyV2.TransfersArePaused.selector);
        ledger.transfer(bob, 100);
        vm.prank(emergencyPeer);
        emergency.proposeUnpause();
        vm.prank(emergencyPeer);
        vm.expectRevert(EmergencyPolicyV2.SelfConfirmation.selector);
        emergency.confirmUnpause();
        emergency.confirmUnpause();
        vm.prank(alice);
        ledger.transfer(bob, 100);
        assertEq(ledger.balanceOf(bob), 100);
    }

    function test_EmergencyPauseBlocksMovementsMintAndBurnUntilDistinctRecovery() public {
        fund(alice, 10_000, keccak256("pause-funding"));
        vm.prank(emergencyPeer);
        emergency.pauseTransfers();
        vm.prank(alice);
        vm.expectRevert(EmergencyPolicyV2.TransfersArePaused.selector);
        ledger.transfer(bob, 100);
        vm.prank(issuer);
        vm.expectRevert(EmergencyPolicyV2.TransfersArePaused.selector);
        issuance.mint(bob, 100, keccak256("mint-ref"), keccak256("paused-mint"));
        vm.prank(issuer);
        vm.expectRevert(EmergencyPolicyV2.TransfersArePaused.selector);
        issuance.burn(alice, 100, keccak256("burn-ref"), keccak256("paused-burn"));
        assertEq(ledger.balanceOf(alice), 10_000);
        assertEq(ledger.balanceOf(bob), 0);
        assertEq(ledger.totalSupply(), 10_000);
        vm.prank(emergencyPeer);
        emergency.proposeUnpause();
        vm.prank(emergencyPeer);
        vm.expectRevert(EmergencyPolicyV2.SelfConfirmation.selector);
        emergency.confirmUnpause();
        emergency.confirmUnpause();
        vm.prank(alice);
        ledger.transfer(bob, 100);
        vm.prank(issuer);
        issuance.mint(bob, 100, keccak256("mint-ref"), keccak256("paused-mint"));
        vm.prank(issuer);
        issuance.burn(alice, 100, keccak256("burn-ref"), keccak256("paused-burn"));
        assertEq(ledger.balanceOf(alice), 9800);
        assertEq(ledger.balanceOf(bob), 200);
        assertEq(ledger.totalSupply(), 10_000);
    }

    function test_EmergencyPauseAlsoBlocksLegalEscrowBurn() public {
        fund(alice, 10_000, keccak256("paused-legal-funding"));
        bytes32 id = escrow.createEscrow(
            alice, bob, 2000, 0, keccak256("paused-legal-case"), 0, keccak256("paused-legal-create")
        );
        vm.prank(emergencyPeer);
        emergency.pauseTransfers();
        vm.expectRevert(EmergencyPolicyV2.TransfersArePaused.selector);
        escrow.burnEscrow(id, keccak256("paused-legal-burn"));
        assertEq(escrow.totalActiveEscrow(), 2000);
        assertEq(ledger.balanceOf(address(escrow)), 2000);
        assertEq(ledger.totalSupply(), 10_000);
        vm.prank(emergencyPeer);
        emergency.proposeUnpause();
        emergency.confirmUnpause();
        escrow.burnEscrow(id, keccak256("paused-legal-burn"));
        assertEq(escrow.totalActiveEscrow(), 0);
        assertEq(ledger.balanceOf(address(escrow)), 0);
        assertEq(ledger.totalSupply(), 8000);
    }

    function test_FullySweptPaymentCannotBypassFrozenRecipient() public {
        fund(alice, 1000, keccak256("frozen-full-sweep-source"));
        fund(bob, 300_000, keccak256("full-wallet"));
        sanctions.freezeAccount(bob, keccak256("frozen-recipient"));
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SanctionsPolicyV2.AccountIsFrozen.selector, bob));
        ledger.transfer(bob, 100);
        assertEq(ledger.balanceOf(alice), 1000);
        assertEq(ledger.balanceOf(bob), 300_000);
        assertEq(ledger.balanceOf(bank), 0);
    }

    function test_ConditionalSettlementUsesLedgerAndAutomaticWaterfall() public {
        fund(alice, 10_000, keccak256("conditional"));
        registry.setCustomLimit(bob, 1000);
        vm.prank(alice);
        ledger.approve(address(payments), 4000);
        vm.prank(alice);
        bytes32 id = payments.createConditionalPayment(
            bob,
            4000,
            IConditionalPayments.ConditionType.DELIVERY,
            0,
            block.timestamp + 1 days,
            address(this),
            keccak256("conditional-case")
        );
        assertEq(ledger.balanceOf(alice), 6000);
        assertEq(ledger.balanceOf(address(payments)), 4000);
        vm.prank(merchant);
        vm.expectRevert(ConditionalPayments.Unauthorized.selector);
        payments.confirmDelivery(id, keccak256("badproof"));
        assertEq(ledger.balanceOf(address(payments)), 4000);
        assertEq(ledger.balanceOf(bob), 0);
        vm.prank(alice);
        payments.confirmDelivery(id, keccak256("proof"));
        assertEq(ledger.balanceOf(bob), 1000);
        assertEq(ledger.balanceOf(bank), 3000);
        assertEq(ledger.balanceOf(address(payments)), 0);
        vm.prank(alice);
        vm.expectRevert(ConditionalPayments.PaymentNotPending.selector);
        payments.confirmDelivery(id, keccak256("again"));
        assertEq(ledger.totalSupply(), 10_000);
    }

    function test_LegalEscrowSeparateCasesConserveAndBurnSupply() public {
        fund(alice, 10_000, keccak256("legal"));
        bytes32 first = escrow.createEscrow(alice, bob, 2000, 0, keccak256("case1"), 0, keccak256("create1"));
        bytes32 second = escrow.createEscrow(alice, bob, 3000, 0, keccak256("case2"), 0, keccak256("create2"));
        assertEq(escrow.activeEscrowBySource(alice), 5000);
        assertEq(ledger.balanceOf(address(escrow)), 5000);
        escrow.releaseEscrow(first, keccak256("release"));
        escrow.burnEscrow(second, keccak256("burnlegal"));
        assertEq(escrow.totalActiveEscrow(), 0);
        assertEq(ledger.balanceOf(address(escrow)), 0);
        assertEq(ledger.balanceOf(alice), 5000);
        assertEq(ledger.balanceOf(bob), 2000);
        assertEq(ledger.totalSupply(), 7000);
    }

    function testFuzz_TransfersAndOverflowConserveSupply(uint96 raw, uint96 moved) public {
        uint256 amount = bound(raw, 1, 1_000_000);
        uint256 transferred = bound(moved, 1, amount);
        fund(alice, amount, keccak256("fuzz"));
        vm.prank(alice);
        ledger.transfer(bob, transferred);
        assertEq(ledger.balanceOf(alice) + ledger.balanceOf(bob) + ledger.balanceOf(bank), amount);
        assertEq(ledger.totalSupply(), amount);
        assertLe(ledger.balanceOf(bob), 300_000);
    }
}
