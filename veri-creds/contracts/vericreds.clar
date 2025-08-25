;; title: VeriCreds - Verifiable Professional Credentials
;; version: 1.0.0
;; summary: A platform for issuing verifiable professional credentials as NFTs
;; description: Companies can issue tamper-proof credentials to employees for roles and skills,
;;              building an unforgeable on-chain professional history using SIP-009 NFTs.

;; traits
;; SIP-009 NFT trait will be implemented through our functions

;; token definitions
(define-non-fungible-token vericred uint)

;; constants
(define-constant CONTRACT-OWNER tx-sender)
(define-constant ERR-NOT-AUTHORIZED (err u401))
(define-constant ERR-NOT-FOUND (err u404))
(define-constant ERR-ALREADY-EXISTS (err u409))
(define-constant ERR-INVALID-CREDENTIAL (err u400))
(define-constant ERR-EXPIRED-CREDENTIAL (err u410))
(define-constant ERR-REVOKED-CREDENTIAL (err u403))

;; data vars
(define-data-var last-token-id uint u0)
(define-data-var contract-paused bool false)

;; data maps

;; Map to store credential metadata
(define-map credential-data
    { token-id: uint }
    {
        issuer: principal,
        recipient: principal,
        credential-type: (string-ascii 50),
        role-title: (string-ascii 100),
        company-name: (string-ascii 100),
        issue-date: uint,
        expiry-date: (optional uint),
        skills: (list 10 (string-ascii 50)),
        metadata-uri: (string-ascii 256),
        is-revoked: bool,
    }
)

;; Map to track company registration and permissions
(define-map authorized-companies
    { company: principal }
    {
        company-name: (string-ascii 100),
        registration-date: uint,
        is-active: bool,
        monthly-limit: uint,
        used-this-month: uint,
        last-reset: uint,
    }
)

;; Map to store employee credential counts
(define-map employee-credentials
    { employee: principal }
    { credential-count: uint }
)

;; Map to track credential revocations with reasons
(define-map revocation-data
    { token-id: uint }
    {
        revoked-by: principal,
        revocation-date: uint,
        reason: (string-ascii 256),
    }
)
