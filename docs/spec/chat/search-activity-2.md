# The store and the stream of a thread

This file has the rows about how Cogwork keeps a conversation and how a window reads it. They are
rules of the storage, of the stream and of the package `@tanstack/ai-harness`. The features of this
folder use them, and most of them bear on no single feature.

## The Thread store

The rows of the second database file: what it holds, and how long it keeps it.

<!-- decisions:rows SS-01, SS-04, SS-10, SS-11, SS-12, SS-13, SS-20, SS-23, SS-A7 -->
<!-- decisions:end -->

## The derived tables and the records of a thread

The rows about the facts of a turn, of a Run and of a thread, and the place of each one.

<!-- decisions:rows SS-31, SS-32, SS-33, SS-40, SS-41, SS-42, SS-43, SS-45, SS-46, CM-10, CM-14, CM-20, CM-21, CM-31, SL-41 -->
<!-- decisions:end -->

## The stream and the fold

The rows about how a client reads a thread, and how the timeline comes from the events.

<!-- decisions:rows SS-05, SS-50, SS-51, SS-52, SS-53, SS-54, SS-55, SS-56, SS-57, SS-58, SS-59, SS-60, MA-424 -->
<!-- decisions:end -->

## The package under the store

The rows about `@tanstack/ai-harness` and `@tanstack/ai-persistence`: what the prototype of the store
found, and the limits of each call.

<!-- decisions:rows MA-735, MA-736, MA-737, MA-738, MA-739, MA-740, MA-741, MA-742, MA-743, MA-744, MA-745, MA-746, MA-1202, MA-1203 -->
<!-- decisions:end -->
