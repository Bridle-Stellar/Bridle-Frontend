/**
 * Builds a real unsigned transaction envelope and prints it as base64 XDR.
 *
 * Fixtures are generated here, in plain Node, because the tests run under
 * jsdom: there the SDK's XDR writer rejects a contract-call function name
 * ("expected Uint8Array" / "XdrString: expected string, Uint8Array, or
 * XdrString") since the bytes and the buffer constructors come from different
 * realms. Node sees a single realm, so the same call builds and round-trips.
 *
 * Usage: node xdrFixtures.mjs '{"contract":"C...","functionName":"set_daily_cap"}'
 */
import { Account, Asset, Networks, Operation, TransactionBuilder, nativeToScVal } from '@stellar/stellar-sdk'

const options = JSON.parse(process.argv[2] ?? '{}')
const source = options.sourceAccount ?? 'GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ'

const builder = new TransactionBuilder(new Account(source, '1'), {
  fee: '100',
  networkPassphrase: Networks.TESTNET,
})

builder.addOperation(
  Operation.invokeContractFunction({
    contract: options.contract,
    function: options.functionName ?? 'set_daily_cap',
    args: (options.addressArgs ?? []).map((address) => nativeToScVal(address)),
  }),
)

if (options.extraPayment) {
  builder.addOperation(Operation.payment({ destination: source, asset: Asset.native(), amount: '1' }))
}

process.stdout.write(builder.setTimeout(30).build().toXDR())
