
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

  describe("Credential Issuance", () => {
    it("should issue credential successfully with valid data", () => {
      const { result } = simnet.callPublicFn("vericreds", "issue-credential", [
        Cl.principal(employee1),
        Cl.stringAscii("Software Engineer"),
        Cl.stringAscii("Senior Full Stack Developer"),
        Cl.list([Cl.stringAscii("JavaScript"), Cl.stringAscii("React"), Cl.stringAscii("Node.js")]),
        Cl.stringAscii("https://example.com/metadata/1"),
        Cl.none()
      ], company1);
      expect(result).toBeOk(Cl.uint(1));
    });

    it("should reject credential issuance from unauthorized company", () => {
      const { result } = simnet.callPublicFn("vericreds", "issue-credential", [
        Cl.principal(employee1),
        Cl.stringAscii("Software Engineer"),
        Cl.stringAscii("Developer"),
        Cl.list([Cl.stringAscii("Python")]),
        Cl.stringAscii("https://example.com/metadata/2"),
        Cl.none()
      ], employee1);
      expect(result).toBeErr(Cl.uint(401));
    });

    it("should reject credential with empty credential type", () => {
      const { result } = simnet.callPublicFn("vericreds", "issue-credential", [
        Cl.principal(employee1),
        Cl.stringAscii(""),
        Cl.stringAscii("Developer"),
        Cl.list([Cl.stringAscii("Python")]),
        Cl.stringAscii("https://example.com/metadata/3"),
        Cl.none()
      ], company1);
      expect(result).toBeErr(Cl.uint(400));
    });

    it("should reject credential with empty role title", () => {
      const { result } = simnet.callPublicFn("vericreds", "issue-credential", [
        Cl.principal(employee1),
        Cl.stringAscii("Engineer"),
        Cl.stringAscii(""),
        Cl.list([Cl.stringAscii("Java")]),
        Cl.stringAscii("https://example.com/metadata/4"),
        Cl.none()
      ], company1);
      expect(result).toBeErr(Cl.uint(400));
    });

    it("should update token counter after successful issuance", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "get-last-token-id", [], deployer);
      expect(result).toBeOk(Cl.uint(1));
    });

    it("should store credential data correctly", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "get-credential-info", [Cl.uint(1)], deployer);
      expect(result).toBeSome(Cl.tuple({
        issuer: Cl.principal(company1),
        recipient: Cl.principal(employee1),
        "credential-type": Cl.stringAscii("Software Engineer"),
        "role-title": Cl.stringAscii("Senior Full Stack Developer"),
        "company-name": Cl.stringAscii("TechCorp Inc"),
        "issue-date": Cl.uint(simnet.blockHeight),
        "expiry-date": Cl.none(),
        skills: Cl.list([Cl.stringAscii("JavaScript"), Cl.stringAscii("React"), Cl.stringAscii("Node.js")]),
        "metadata-uri": Cl.stringAscii("https://example.com/metadata/1"),
        "is-revoked": Cl.bool(false)
      }));
    });
  });

  describe("NFT Properties", () => {
    it("should return correct owner for credential", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "get-owner", [Cl.uint(1)], deployer);
      expect(result).toBeOk(Cl.some(Cl.principal(employee1)));
    });

    it("should return correct token URI", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "get-token-uri", [Cl.uint(1)], deployer);
      expect(result).toBeOk(Cl.some(Cl.stringAscii("https://example.com/metadata/1")));
    });

    it("should reject transfer attempts", () => {
      const { result } = simnet.callPublicFn("vericreds", "transfer", [
        Cl.uint(1),
        Cl.principal(employee1),
        Cl.principal(accounts.get("wallet_3")!)
      ], employee1);
      expect(result).toBeErr(Cl.uint(401));
    });
  });

  describe("Credential Verification", () => {
    it("should validate issued credential as valid", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "is-credential-valid", [Cl.uint(1)], deployer);
      expect(result).toBeBool(true);
    });

    it("should confirm credential exists", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "credential-exists", [Cl.uint(1)], deployer);
      expect(result).toBeBool(true);
    });

    it("should return false for non-existent credential", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "credential-exists", [Cl.uint(999)], deployer);
      expect(result).toBeBool(false);
    });

    it("should return correct credential summary", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "get-credential-summary", [Cl.uint(1)], deployer);
      expect(result).toBeOk(Cl.tuple({
        "token-id": Cl.uint(1),
        "credential-type": Cl.stringAscii("Software Engineer"),
        "role-title": Cl.stringAscii("Senior Full Stack Developer"),
        "company-name": Cl.stringAscii("TechCorp Inc"),
        "issue-date": Cl.uint(simnet.blockHeight),
        "is-valid": Cl.bool(true),
        "is-revoked": Cl.bool(false),
        recipient: Cl.principal(employee1)
      }));
    });
  });

  describe("Employee Credential Tracking", () => {
    it("should track employee credential count", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "get-employee-credential-count", [Cl.principal(employee1)], deployer);
      expect(result).toBeUint(1);
    });

    it("should return zero for employee with no credentials", () => {
      const { result } = simnet.callReadOnlyFn("vericreds", "get-employee-credential-count", [Cl.principal(accounts.get("wallet_3")!)], deployer);
      expect(result).toBeUint(0);
    });
  });
});
