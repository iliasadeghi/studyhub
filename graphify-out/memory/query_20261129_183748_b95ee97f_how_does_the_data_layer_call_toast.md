---
type: "query"
date: "2026-11-29T18:37:48.402655+00:00"
question: "How does the data layer call toast()?"
contributor: "graphify"
outcome: "useful"
source_nodes: ["toast()", "remote()", "unwrap()", "subscribeToRoster", "subscribeToSchool"]
---

# Q: How does the data layer call toast()?

## Answer

Traced via graphify explain toast(), remote(), unwrap() and graphify path useTaskStore -> toast(). Data-layer toast() use: (1) sync.ts remote() L20/L23 is the main funnel - it rolls back an optimistic write and shows an error toast; 16 call sites in authStore, classStore, eventStore, noteStore and taskStore reach toast() in 2 hops (useTaskStore -> remote() -> toast()). (2) services/roster.ts subscribeToRoster L39 success toast when a student joins. (3) stores/schoolStore.ts subscribeToSchool L144 announcement toast. (4) services/messages.ts send() catch block (about L172) error toast - graph has the import edge but no calls edge, because the call is inside an object-literal method. unwrap() (sync.ts L33) does not toast; it only throws, so rpc() -> unwrap() is a plain error helper. Zustand getState works outside React, so testing is not blocked; the real cost is that the data layer decides user-facing messages. A small fix is to inject a notifier into sync.ts instead of importing uiStore.

## Outcome

- Signal: useful

## Source Nodes

- toast()
- remote()
- unwrap()
- subscribeToRoster
- subscribeToSchool