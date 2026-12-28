import type { UnsignedTransactionEnvelope } from '../api/types'
import { DEMO_MODE } from '../demo/demoMode'
import { AccountChangedError, readLiveWallet, signXdr, WalletLockedError } from './freighter'
import { assertSigningNetwork, EXPECTED_NETWORK_PASSPHRASE, isExpectedNetwork, NetworkMismatchError } from './network'
import { expectedPolicyContractId } from './policyContract'
import { submitSignedXdr } from './submitTx'
import { type ExpectedTxIntent, verifyTransactionXdr } from './verifyTxXdr'

/**
 * Core "build -> sign with Freighter -> submit" step shared by every policy
 * write, whether fired one at a time (see usePolicyMutation) or as a
 * sequence (see the onboarding wizard).
 *
 * The owner's own Freighter signature is the only thing that changes
 * policy: this never signs on anyone's behalf. Network safety is checked
 * twice — before asking the backend to build anything, and again right
 * before signing against Freighter's live network and the network the
 * envelope was built for. The envelope is then parsed and its contract calls
 * compared against the configured contract (issue #114): a backend that
 * swaps in a transaction for another contract gets it refused here, before
 * Freighter ever sees it.
 */
export async function signAndSubmitPolicyTx(
  build: () => Promise<UnsignedTransactionEnvelope>,
  wallet: { address: string; networkPassphrase: string },
  expectedIntent?: Pick<ExpectedTxIntent, 'functionName'>,
): Promise<{ hash: string }> {
  if (!isExpectedNetwork(wallet.networkPassphrase)) throw new NetworkMismatchError(wallet.networkPassphrase)

  const envelope = await build()
  // Demo builds: the mock backend already applied the change when it
  // "built" it; there's no wallet to sign with and no network to submit to.
  if (DEMO_MODE) return { hash: 'demo-not-submitted' }

  const live = await readLiveWallet()
  if (live) {
    // Freighter can be locked, or switched to another account, at any time.
    if (live.address === '') throw new WalletLockedError()
    if (live.address !== wallet.address) throw new AccountChangedError(wallet.address, live.address)
  }
  assertSigningNetwork({ walletPassphrase: live?.networkPassphrase ?? wallet.networkPassphrase, envelopePassphrase: envelope.network_passphrase })
  verifyTransactionXdr(envelope.xdr, {
    sourceAccount: wallet.address,
    networkPassphrase: EXPECTED_NETWORK_PASSPHRASE,
    contractId: expectedPolicyContractId(),
    functionName: expectedIntent?.functionName,
  })

  const signedXdr = await signXdr(envelope.xdr, { networkPassphrase: envelope.network_passphrase, address: wallet.address })
  return submitSignedXdr(signedXdr, envelope.network_passphrase)
}
