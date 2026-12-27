//! What budlum.xyz needs of a wallet, and nothing else.
//!
//! The page opens a wallet and gives it a place on the land. It never sends
//! anything: there is no function here that signs a transaction. The keys and
//! the address come from the protocol's own wallet core, so the words that are
//! shown here open the same account in every Budlum wallet.
//!
//! A place is taken with two of the three keys of the account, Ed25519 and
//! ML-DSA-87. The third, the device's hash key, can sign each of its leaves
//! only once; which leaf is next is known to the wallet somebody uses every
//! day and not to this page, so it is never touched here.
#![forbid(unsafe_code)]

use budlum_wallet_core::crypto::auth_policy::{address_v4, key_digest, policy_commitment, DeviceRow};
use budlum_wallet_core::crypto::key_derivation::RootSecret;
use budlum_wallet_core::wallet_v3::WalletV3;
use budlum_wallet_core::mnemonic_to_entropy;
use ed25519_dalek::{Signature, Signer, SigningKey, VerifyingKey};
use ml_dsa::signature::Keypair as _;
use sha3::{Digest, Sha3_256};
use wasm_bindgen::prelude::*;
use zeroize::Zeroizing;

type Lattice = ml_dsa::MlDsa87;

/// Names what is signed. No transaction of the protocol carries this tag, so a
/// signature made here can never be used on the chain.
const TAG: &[u8] = b"BDLM_XYZ_PLACE_V1";
/// The FIPS 204 context of the same signature.
const CONTEXT: &[u8] = b"BUDLUM-XYZ-PLACE-V1";
const VERSION: u8 = 1;
const ED_KEY: usize = 32;
const ML_KEY: usize = 2592;
const DIGEST: usize = 32;
const ED_SIGN: usize = 64;
const ML_SIGN: usize = 4627;
/// How long a proof is: every part of it has a fixed length.
pub const PROOF: usize = 1 + ED_KEY + ML_KEY + 2 * DIGEST + ED_SIGN + ML_SIGN;

/// How far the land goes from its middle, in each direction.
pub const FAR: i32 = 999_999;

fn refuse(why: impl core::fmt::Display) -> String {
    why.to_string()
}

/// The 32 bytes both keys sign.
fn message(address: &[u8; 32], chain: u64, x: i32, y: i32, time: u64) -> [u8; 32] {
    let mut hasher = Sha3_256::new();
    let (chain, x, y, time) = (
        chain.to_be_bytes(),
        x.to_be_bytes(),
        y.to_be_bytes(),
        time.to_be_bytes(),
    );
    for part in [TAG, address.as_slice(), &chain, &x, &y, &time] {
        hasher.update(u32::try_from(part.len()).unwrap_or(u32::MAX).to_be_bytes());
        hasher.update(part);
    }
    hasher.finalize().into()
}

fn address_of(text: &str) -> Option<[u8; 32]> {
    let bytes = hex::decode(text.strip_prefix("0x").unwrap_or(text)).ok()?;
    bytes.try_into().ok()
}

/// The parts of an account that a place is signed with.
struct Account {
    address: [u8; 32],
    ed: Zeroizing<[u8; 32]>,
    ml: Zeroizing<[u8; 32]>,
    root: [u8; 32],
    device: [u8; 32],
}

fn account(entropy: &[u8]) -> Result<Account, String> {
    let secret = RootSecret::derive(entropy, "").map_err(refuse)?;
    let whole = secret
        .policy_account(0, 0, 0, DeviceRow::L5, 0)
        .map_err(refuse)?;
    Ok(Account {
        address: whole.address,
        ed: secret.seed_ed25519(0, 0),
        ml: secret.xi_mldsa87(0, 0),
        root: key_digest(&whole.root_public_key),
        device: whole.first_device.digest(),
    })
}

fn prove(
    account: &Account,
    chain: u64,
    x: i32,
    y: i32,
    time: u64,
    random: &[u8; 32],
) -> Result<Vec<u8>, String> {
    if x.abs() > FAR || y.abs() > FAR {
        return Err("the place is outside the land".into());
    }
    let said = message(&account.address, chain, x, y, time);
    let ed = SigningKey::from_bytes(&account.ed);
    let ml = ml_dsa::SigningKey::<Lattice>::from_seed((&*account.ml).into());
    // FIPS 204, algorithm 2: 0x00, the length of the context, the context, the message.
    let head = [0u8, u8::try_from(CONTEXT.len()).map_err(refuse)?];
    let parts: [&[u8]; 3] = [head.as_slice(), CONTEXT, said.as_slice()];
    let signed = ml.expanded_key().sign_internal(&parts, random.into()).encode();
    let mut proof = Vec::with_capacity(PROOF);
    proof.push(VERSION);
    proof.extend_from_slice(ed.verifying_key().as_bytes());
    proof.extend_from_slice(ml.verifying_key().encode().as_ref());
    proof.extend_from_slice(&account.root);
    proof.extend_from_slice(&account.device);
    proof.extend_from_slice(&ed.sign(&said).to_bytes());
    proof.extend_from_slice(signed.as_ref());
    Ok(proof)
}

fn proven(address: &str, chain: u64, x: i32, y: i32, time: u64, proof: &[u8]) -> Option<()> {
    let address = address_of(address)?;
    if proof.len() != PROOF || x.abs() > FAR || y.abs() > FAR {
        return None;
    }
    let (version, rest) = proof.split_first()?;
    let (ed_key, rest) = rest.split_at(ED_KEY);
    let (ml_key, rest) = rest.split_at(ML_KEY);
    let (root, rest) = rest.split_at(DIGEST);
    let (device, rest) = rest.split_at(DIGEST);
    let (ed_sign, ml_sign) = rest.split_at(ED_SIGN);
    let ed_key: [u8; ED_KEY] = ed_key.try_into().ok()?;
    let commitment = policy_commitment(
        &ed_key,
        &key_digest(ml_key),
        &root.try_into().ok()?,
        &device.try_into().ok()?,
    );
    if *version != VERSION || address_v4(&commitment) != address {
        return None;
    }
    let said = message(&address, chain, x, y, time);
    let key = VerifyingKey::from_bytes(&ed_key).ok().filter(|key| !key.is_weak())?;
    key.verify_strict(&said, &Signature::from_bytes(&ed_sign.try_into().ok()?))
        .ok()?;
    let key = ml_dsa::EncodedVerifyingKey::<Lattice>::try_from(ml_key).ok()?;
    let sign = ml_dsa::EncodedSignature::<Lattice>::try_from(ml_sign).ok()?;
    let sign = ml_dsa::Signature::<Lattice>::decode(&sign)?;
    ml_dsa::VerifyingKey::<Lattice>::decode(&key)
        .verify_with_context(&said, CONTEXT, &sign)
        .then_some(())
}

/// A wallet that was opened on the page. It is wiped when it is let go.
#[wasm_bindgen]
pub struct Opened {
    words: Zeroizing<String>,
    account: Account,
}

#[wasm_bindgen]
impl Opened {
    /// A new wallet from 32 random bytes.
    ///
    /// # Errors
    ///
    /// When the bytes are not 32, or are all the same.
    #[wasm_bindgen(js_name = fresh)]
    pub fn fresh(entropy: Vec<u8>) -> Result<Opened, String> {
        let entropy = Zeroizing::new(entropy);
        if entropy.len() != 32 || entropy.iter().all(|one| *one == entropy[0]) {
            return Err("32 random bytes are needed".into());
        }
        let wallet = WalletV3::from_entropy(&entropy, "").map_err(refuse)?;
        Ok(Self {
            words: Zeroizing::new(wallet.mnemonic().to_owned()),
            account: account(&entropy)?,
        })
    }

    /// The wallet of 24 words.
    ///
    /// # Errors
    ///
    /// When there are not 24 words, one of them is not on the list, or the
    /// last does not fit the others.
    #[wasm_bindgen(js_name = known)]
    pub fn known(words: String) -> Result<Opened, String> {
        let words = Zeroizing::new(words);
        let entropy = Zeroizing::new(mnemonic_to_entropy(&words).map_err(refuse)?);
        if entropy.len() != 32 {
            return Err("24 words are needed".into());
        }
        let wallet = WalletV3::from_entropy(&entropy, "").map_err(refuse)?;
        Ok(Self {
            words: Zeroizing::new(wallet.mnemonic().to_owned()),
            account: account(&entropy)?,
        })
    }

    /// The 24 words, to be written down.
    #[must_use]
    pub fn words(&self) -> String {
        self.words.to_string()
    }

    /// The address, 64 characters.
    #[must_use]
    pub fn address(&self) -> String {
        hex::encode(self.account.address)
    }

    /// The proof that this account takes the place `x`, `y`. `time` is in
    /// milliseconds; `random` hedges the ML-DSA signature.
    ///
    /// # Errors
    ///
    /// When the place is outside the land, or there are not 32 random bytes.
    pub fn place(&self, chain: u32, x: i32, y: i32, time: f64, random: Vec<u8>) -> Result<Vec<u8>, String> {
        let random: [u8; 32] = random.try_into().map_err(|_| "32 random bytes are needed")?;
        prove(&self.account, chain.into(), x, y, time as u64, &random)
    }
}

/// Whether the account of `address` took the place `x`, `y` at `time`.
#[wasm_bindgen]
#[must_use]
pub fn placed(address: &str, chain: u32, x: i32, y: i32, time: f64, proof: &[u8]) -> bool {
    time.is_finite() && time >= 0.0 && proven(address, chain.into(), x, y, time as u64, proof).is_some()
}

/// Twenty-four words that open nothing anybody has: the page lays some of them
/// between the missing ones, and whoever wrote theirs down picks the right ones.
///
/// # Errors
///
/// When there are not 32 random bytes.
#[wasm_bindgen]
pub fn others(random: Vec<u8>) -> Result<String, String> {
    if random.len() != 32 {
        return Err("32 random bytes are needed".into());
    }
    budlum_wallet_core::entropy_to_mnemonic(&random).map_err(refuse)
}

#[cfg(test)]
mod tests {
    use super::*;

    const CHAIN: u64 = 45_261;

    #[test]
    fn the_words_open_the_same_account_as_the_wallet_core() {
        let entropy: Vec<u8> = (0..32).collect();
        let opened = Opened::fresh(entropy.clone()).unwrap();
        let core = WalletV3::from_entropy(&entropy, "").unwrap();
        assert_eq!(opened.words(), core.mnemonic());
        assert_eq!(opened.words().split_whitespace().count(), 24);
        assert_eq!(opened.address(), hex::encode(core.address_list(0, 1).unwrap()[0]));
        assert_eq!(Opened::known(opened.words()).unwrap().address(), opened.address());
    }

    #[test]
    fn a_place_is_proven_for_its_account_its_cube_its_chain_and_its_time() {
        let opened = Opened::fresh((1..33).collect()).unwrap();
        let other = Opened::fresh((2..34).collect()).unwrap();
        let proof = prove(&opened.account, CHAIN, -40, 7, 1_700_000_000_000, &[3; 32]).unwrap();
        assert_eq!(proof.len(), PROOF);
        let address = opened.address();
        let holds = |address: &str, chain, x, y, time, proof: &[u8]| proven(address, chain, x, y, time, proof).is_some();
        assert!(holds(&address, CHAIN, -40, 7, 1_700_000_000_000, &proof));
        assert!(!holds(&address, CHAIN, -40, 8, 1_700_000_000_000, &proof));
        assert!(!holds(&address, CHAIN, -41, 7, 1_700_000_000_000, &proof));
        assert!(!holds(&address, 45_262, -40, 7, 1_700_000_000_000, &proof));
        assert!(!holds(&address, CHAIN, -40, 7, 1_700_000_000_001, &proof));
        assert!(!holds(&other.address(), CHAIN, -40, 7, 1_700_000_000_000, &proof));
        for at in [0, 1, 40, 2_700, 2_640, 2_760, 3_000, PROOF - 1] {
            let mut bent = proof.clone();
            bent[at] ^= 1;
            assert!(!holds(&address, CHAIN, -40, 7, 1_700_000_000_000, &bent), "byte {at}");
        }
        assert!(!holds(&address, CHAIN, -40, 7, 1_700_000_000_000, &proof[..PROOF - 1]));
        assert!(prove(&opened.account, CHAIN, FAR + 1, 0, 0, &[3; 32]).is_err());
    }

    #[test]
    fn twelve_words_and_a_wrong_word_are_refused() {
        assert!(Opened::known("abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about".into()).is_err());
        let words = Opened::fresh((5..37).collect()).unwrap().words();
        let bent = words.replacen(words.split(' ').next().unwrap(), "zebra", 1);
        assert!(Opened::known(bent).is_err() || words.starts_with("zebra"));
        assert!(Opened::fresh(vec![7; 32]).is_err());
        assert!(Opened::fresh(vec![1, 2]).is_err());
    }
}
