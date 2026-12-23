# Secrets

A secret is a value that Cogwork uses and that is private to the person: an API key, a token, a password. This area is
about three ways in which a secret comes into Cogwork. An agent asks for it in a card of the thread. A
person marks an environment variable of a Harness account as sensitive. A person or an agent saves a
key for an MCP server, for GitHub or for Linear.

The Settings pages that hold the fields are in other files of this folder. This file has what those
fields do with a secret. The last section has the rows about the Data folder, which holds the
Credential store.

## Secret request card

An agent asks for a secret that only the person has.

<!-- decisions:features SE-01 -->
<!-- decisions:end -->

## Sensitive environment variables

A Harness account can need an API key as an environment variable, and the person marks that variable as
sensitive.

<!-- decisions:features SE-04 -->
<!-- decisions:end -->

## Keys in the Credential store

A person or an agent gives Cogwork a key for an MCP server, for GitHub or for Linear.

<!-- decisions:features SE-05 -->
<!-- decisions:end -->

## The Data folder: the rows of no feature

These rows are about the folder that holds what Cogwork writes on a machine, and about how a process
finds it. They bear on how the app starts and how a test starts it, and on no feature of the chat spec.

<!-- decisions:rows DA-01, DA-03, DA-04, DA-05, DA-06, DA-08 -->
<!-- decisions:end -->

## Not in this spec

<!-- decisions:out-of-scope SE-02, SE-03, SE-06 -->
<!-- decisions:end -->
