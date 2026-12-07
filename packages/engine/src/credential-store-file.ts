import * as Schema from "effect/Schema";

import { StoredConnectionCredential, StoredCredential, StoredProviderKey } from "./credential-store";

const CredentialFileV1 = Schema.Struct({
  version: Schema.Literal(1),
  credentials: Schema.Array(StoredCredential),
});

const CredentialFileV2 = Schema.Struct({
  version: Schema.Literal(2),
  credentials: Schema.Array(StoredCredential),
  providerKeys: Schema.Array(StoredProviderKey),
});

export const CredentialFile = Schema.Struct({
  version: Schema.Literal(3),
  credentials: Schema.Array(StoredCredential),
  providerKeys: Schema.Array(StoredProviderKey),
  connectionCredentials: Schema.Array(StoredConnectionCredential),
});
export type CredentialFile = typeof CredentialFile.Type;

export const CredentialFileWire = Schema.Union([CredentialFile, CredentialFileV2, CredentialFileV1]);
export type CredentialFileWire = typeof CredentialFileWire.Type;

export interface CredentialFileContents {
  readonly credentials: ReadonlyArray<StoredCredential>;
  readonly providerKeys: ReadonlyArray<StoredProviderKey>;
  readonly connectionCredentials: ReadonlyArray<StoredConnectionCredential>;
}

export const contentsOf = (file: CredentialFileWire): CredentialFileContents => ({
  credentials: file.credentials,
  providerKeys: file.version === 1 ? [] : file.providerKeys,
  connectionCredentials: file.version === 3 ? file.connectionCredentials : [],
});
