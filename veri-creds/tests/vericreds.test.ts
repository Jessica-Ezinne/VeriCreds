
import { describe, expect, it } from "vitest";
import { Cl } from "@stacks/transactions";

const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const company1 = accounts.get("wallet_1")!;
const employee1 = accounts.get("wallet_2")!;

describe("VeriCreds Contract - Basic Tests", () => {
  describe("Contract Initialization", () => {
    it("should initialize contract with correct initial state", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "get-contract-info", [], deployer);
      expect(result).toBeOk(Cl.tuple({
        version: Cl.stringAscii("1.0.0"),
        name: Cl.stringAscii("VeriCreds"),
        description: Cl.stringAscii("Verifiable Professional Credentials Platform"),
        "total-credentials": Cl.uint(0),
        "contract-paused": Cl.bool(false),
        "contract-owner": Cl.principal(deployer)
      }));
    });

    it("should have last token ID initialized to 0", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "get-last-token-id", [], deployer);
      expect(result).toBeOk(Cl.uint(0));
    });

    it("should not be paused initially", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "get-contract-paused", [], deployer);
      expect(result).toBeBool(false);
    });

    it("should identify contract owner correctly", () => {
      const { result: ownerResult } = simnet.callReadOnlyFn("vericreds", "is-contract-owner", [Cl.principal(deployer)], deployer);
      expect(ownerResult).toBeBool(true);

      const { result: nonOwnerResult } = simnet.callReadOnlyFn("vericreds", "is-contract-owner", [Cl.principal(company1)], deployer);
      expect(nonOwnerResult).toBeBool(false);
    });
  });

  describe("Company Registration", () => {
    it("should allow company registration with valid data", () => {
      const { result } = simnet.callPublicFn("vericreds", "register-company", [
        Cl.stringAscii("TechCorp Inc"),
        Cl.uint(100)
      ], company1);
      expect(result).toBeOk(Cl.principal(company1));
    });

    it("should prevent duplicate company registration", () => {
      simnet.callPublicFn("vericreds", "register-company", [
        Cl.stringAscii("TechCorp Inc"),
        Cl.uint(100)
      ], company1);

      const { result } = simnet.callPublicFn("vericreds", "register-company", [
        Cl.stringAscii("TechCorp Inc Duplicate"),
        Cl.uint(50)
      ], company1);
      expect(result).toBeErr(Cl.uint(409));
    });

    it("should reject registration with empty company name", () => {
      const { result } = simnet.callPublicFn("vericreds", "register-company", [
        Cl.stringAscii(""),
        Cl.uint(100)
      ], accounts.get("wallet_3")!);
      expect(result).toBeErr(Cl.uint(400));
    });

    it("should reject registration with zero monthly limit", () => {
      const { result } = simnet.callPublicFn("vericreds", "register-company", [
        Cl.stringAscii("BadCorp"),
        Cl.uint(0)
      ], accounts.get("wallet_3")!);
      expect(result).toBeErr(Cl.uint(400));
    });

    it("should store company information correctly", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "get-company-info", [Cl.principal(company1)], deployer);
      expect(result).toBeSome(Cl.tuple({
        "company-name": Cl.stringAscii("TechCorp Inc"),
        "registration-date": Cl.uint(simnet.blockHeight),
        "is-active": Cl.bool(true),
        "monthly-limit": Cl.uint(100),
        "used-this-month": Cl.uint(0),
        "last-reset": Cl.uint(simnet.blockHeight)
      }));
    });
  });

  describe("Authorization Checks", () => {
    it("should authorize registered company", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "is-company-authorized", [Cl.principal(company1)], deployer);
      expect(result).toBeBool(true);
    });

    it("should not authorize unregistered company", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "is-company-authorized", [Cl.principal(employee1)], deployer);
      expect(result).toBeBool(false);
    });

    it("should allow registered company to issue credentials initially", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "can-issue-credential", [Cl.principal(company1)], deployer);
      expect(result).toBeBool(true);
    });
  });
});
