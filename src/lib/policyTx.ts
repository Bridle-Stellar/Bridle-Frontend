import type { UnsignedTransactionEnvelope } from '../api/types'
import { DEMO_MODE } from '../demo/demoMode'
import { readLiveWallet, signXdr } from './freighter'
import { assertSigningNetwork, isExpectedNetwork, NetworkMismatchError } from './network'
import { submitSignedXdr } from './submitTx'

/**
 * Core "build -> sign with Freighter -> submit" step shared by every policy
 * write, whether fired one at a time (see usePolicyMutation) or as a
 * sequence (see the onboarding wizard).
 *
 * The owner's own Freighter signature is the only thing that changes
 * policy: this never signs on anyone's behalf. Network safety is checked
 * twice — before asking the backend to build anything, and again right
 * before signing against Freighter's live network and the network the
 * envelope was built for.
 */
export async function signAndSubmitPolicyTx(
  build: () => Promise<UnsignedTransactionEnvelope>,
  wallet: { address: string; networkPassphrase: string },
): Promise<{ hash: string }> {
  if (!isExpectedNetwork(wallet.networkPassphrase)) throw new NetworkMismatchError(wallet.networkPassphrase)

  const envelope = await build()
  // Demo builds: the mock backend already applied the change when it
  // "built" it; there's no wallet to sign with and no network to submit to.
  if (DEMO_MODE) return { hash: 'demo-not-submitted' }

  const live = await readLiveWallet()
  assertSigningNetwork({ walletPassphrase: live?.networkPassphrase ?? wallet.networkPassphrase, envelopePassphrase: envelope.network_passphrase })

  const signedXdr = await signXdr(envelope.xdr, { networkPassphrase: envelope.network_passphrase, address: wallet.address })
  return submitSignedXdr(signedXdr, envelope.network_passphrase)
}
