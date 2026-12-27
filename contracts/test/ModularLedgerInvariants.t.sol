// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
import "forge-std/Test.sol";
import "forge-std/StdInvariant.sol";
import "../src/v2/TokenLedgerV2.sol";
import "../src/v2/MintBurnControllerV2.sol";
import "../src/v2/EscrowControllerV2.sol";

contract ModularHandler is Test {
    TokenLedgerV2 public ledger;
    MintBurnControllerV2 public issuance;
    EscrowControllerV2 public escrowController;
    address public authority;
    address[3] public actors;
    mapping(address => bytes32) public activeCase;
    uint256 public nonce;

    constructor(TokenLedgerV2 l, MintBurnControllerV2 m, EscrowControllerV2 e, address a, address[3] memory wallets) {
        ledger = l;
        issuance = m;
        escrowController = e;
        authority = a;
        actors = wallets;
    }

    function mint(uint256 who, uint96 raw) external {
        uint256 amount = bound(raw, 1, 1_000_000);
        vm.prank(authority);
        try issuance.mint(actors[who % 3], amount, keccak256("reference"), bytes32(++nonce)) { } catch { }
    }

    function burn(uint256 who, uint96 raw) external {
        address actor = actors[who % 3];
        uint256 balance = ledger.balanceOf(actor);
        if (balance == 0) return;
        vm.prank(authority);
        try issuance.burn(actor, bound(raw, 1, balance), keccak256("reference"), bytes32(++nonce)) { } catch { }
    }

    function escrow(uint256 who, uint96 raw) external {
        address actor = actors[who % 3];
        uint256 balance = ledger.balanceOf(actor);
        if (balance == 0 || activeCase[actor] != 0) return;
        vm.prank(authority);
        try escrowController.createEscrow(
            actor, actor, bound(raw, 1, balance), 0, keccak256("case"), 0, bytes32(++nonce)
        ) returns (
            bytes32 id
        ) {
            activeCase[actor] = id;
        } catch { }
    }

    function release(uint256 who) external {
        address actor = actors[who % 3];
        bytes32 id = activeCase[actor];
        if (id == 0) return;
        vm.prank(authority);
        try escrowController.releaseEscrow(id, bytes32(++nonce)) {
            delete activeCase[actor];
        } catch { }
    }

    function burnEscrow(uint256 who) external {
        address actor = actors[who % 3];
        bytes32 id = activeCase[actor];
        if (id == 0) return;
        vm.prank(authority);
        try escrowController.burnEscrow(id, bytes32(++nonce)) {
            delete activeCase[actor];
        } catch { }
    }
}

contract TokenLedgerInvariantTest is StdInvariant, Test {
    TokenLedgerV2 internal ledger;
    EscrowControllerV2 internal escrow;
    address[3] internal actors;

    function setUp() public {
        actors = [makeAddr("alice"), makeAddr("bob"), makeAddr("merchant")];
        address authority = makeAddr("authority");
        ledger = new TokenLedgerV2(address(this));
        MintBurnControllerV2 issuance = new MintBurnControllerV2(
            address(ledger), address(this), authority, authority, type(uint128).max, 1_000_000, 1_000_000
        );
        escrow = new EscrowControllerV2(address(ledger), authority);
        ledger.setControllerCapabilities(address(issuance), ledger.CAPABILITY_MINT() | ledger.CAPABILITY_BURN());
        ledger.setControllerCapabilities(address(escrow), ledger.CAPABILITY_MOVE() | ledger.CAPABILITY_BURN());
        targetContract(address(new ModularHandler(ledger, issuance, escrow, authority, actors)));
    }

    function invariant_TotalSupplyEqualsBalancesIncludingEscrowCustody() public view {
        uint256 sum = ledger.balanceOf(address(escrow));
        for (uint256 i; i < 3; i++) {
            sum += ledger.balanceOf(actors[i]);
        }
        assertEq(ledger.totalSupply(), sum);
    }

    function invariant_EscrowRecordsMatchCustody() public view {
        uint256 sum;
        for (uint256 i; i < 3; i++) {
            sum += escrow.activeEscrowBySource(actors[i]);
        }
        assertEq(escrow.totalActiveEscrow(), sum);
        assertEq(ledger.balanceOf(address(escrow)), sum);
    }
}
