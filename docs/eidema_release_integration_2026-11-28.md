# Local Eidema release integration

This checkout integrates the verified explicit-memory candidate into current main.
It is a local qualification candidate; these instructions do not enable the preview
by default or assert that a desktop/model quality run has passed.

## Pinned inputs

- Host archive baseline: `4416702a2981dc7e0cedc11fbb36eced489bfb4f`.
- Tracked main snapshot: `4418f1e874047a374cd226377591dd3bac05a561`.
- Effective runtime manifest SHA-256:
  `7632424925b1cd6fd578c97d27e0e1af5488284eea457759199a3e35742a4e48`.
- Native stage manifest SHA-256:
  `c39e4eda45fa230950205ce4511abbbdfb96be0abb7f34873aaefed7db632c16`.
- Independent Eidema source `514cb4b5e2e8e4a0f210e3f7014ea2c3cee55e0e`.
  The wheel is `eidema-0.2.0a2-py3-none-any.whl` with SHA-256
  `234283607d95311d66a62c9a7b78d9061596e468eb9d72a51f45deb67f861454`.

The ordinary changed Host modules and effective Host/LLM/TTS deltas were compared
with the archive baseline and applied to the merged checkout. The SDK is installed
from the pinned wheel through the existing packaging contract. Product imports do
not load archive build directories, SDK source overlays, trial transport or trial
observation harnesses.

## Alpha.2 interface qualification

The live lookup path uses public SDK interfaces for query sharing, evidence
preflight and output lineage. Each mixed lookup encodes at most once, only when
there are eligible vectors. The Host still owns Session freshness, receiver
permissions and the exact selection and answer request format. Schema 19,
the maintenance checkpoint store and the speech binding retain their existing
contracts.

The fixed-receipt comparison used Amadeus `19e198fb` with Eidema
`0.2.0a1` as the baseline. Both arms fixed the clocks, synthetic identifiers
and source-delivery frontier. All 24 scenarios matched, including the exact
message content for 33 requests, 20 recorded output read sets, published
text and queued speech text. The comparison also covered a wide selection
that saw 18 original excerpts and delivered one complete record. All
selector reads remained in its durable dependency set.

The schema round trip opened the same synthetic store in `0.2.0a1`,
`0.2.0a2` and `0.2.0a1` again. The old SDK still recognized the forget
operation performed with the new SDK. The comparison used fixed provider
responses. Live model behavior and physical audio latency have their own
desktop acceptance runs.

## Explicit preview lifecycle

Use a fresh synthetic Session directory and memory database for qualification.
Identity and project scope belong to the Host; request parameters cannot replace
them. Configure the backend before starting it:

| Condition | Effect |
| --- | --- |
| `AMADEUS_MEMORY_USE_ENABLED=true` | Enables memory use, explicit Session lookup and retirement of queued speech that depends on recalled evidence. |
| `AMADEUS_MEMORY_EXTRACTION_ENABLED=true` | Allows separate background formation requests for newly committed and eligible conversation sources. |

For qualification, `AMADEUS_MVP_SCOPED_RECALL=0` disables scoped original selection
inside explicit Session lookup. Selection is otherwise available when memory use is enabled.

After the normal Host startup completes, send the existing `chat.send` request
with `memory_lookup: true`, its real `session_id`, and a fresh `turn_id`. This
retains the admitted question source and bypasses Work/AUIP routing. The desktop
explicit-memory action uses this request. A normal role-proposed `memory_lookup`
continues to use the shared lookup pipeline with its regular evidence budget.

When application interaction is enabled, idle AUIP discovery can run alongside
the initial Chat request. The character can propose a lookup during discovery.
The Host waits for the pending AUIP decision before reading memory. Only an
operation that Chat will route takes precedence, including an independent
launch or a supported after-Work request. A failed decision or a newly focused
app that the idle entry cannot control leaves the authorized lookup available.
Ordinary conversation can still stream its first text and speech during discovery.
Focused app and browser contexts do not offer the role this read operation.

Scoped selection runs only when the bounded initial evidence pack omits originals
for its payload budget, contains no saved-note group, and the accepted question has
a known clock. It can use a bounded semantic reserve when an installed embedder
supports passage splitting. It never includes the current question as evidence.
The selector's actual source reads remain in the final read set even when only a
subset appears in the answer. A revision, withdrawal, identity change or permission
change before publication blocks a stale answer. Answer clocks use minute and
origin-offset presentation; canonical source timestamps remain exact.

The initial packet remains bounded by eight groups, 1,024 estimated tokens and
8,192 bytes. A user-requested single-original follow-up may use 1,536 tokens and
nine groups, while preserving source/byte limits and all earlier read dependencies.
Role-proposed lookup retains the original eight-group/token bound. There is still
only one supplemental read and one final buffered answer.

Desktop formation uses DeepSeek Flash Low in a separate background request.
The Memory panel exposes versioned warm suggestions, evidence and review.
The desktop pauses cold generation while preserving any existing cold binding.
Tools can also pass trusted Python `DesktopMemoryMaintenance` to `bootstrap`
with explicit per-Session authority, scope, providers, clock and SDK budget.
Reformation, adoption selectors and automatic cold context retain their separate
trusted options. Experimental ordinary injection requires an explicitly configured
`AMADEUS_MEMORY_SEMANTIC_THRESHOLD`; the embedder selects the retrieval model only.
Maintenance uses the normal Host store and receiver, yields to foreground/audio
work, and joins issued work before store close.

## Local checks

```powershell
python tools/package_eidema.py check
uv lock --check --offline
uv sync --locked --extra dev
uv run --locked --no-sync python -m pytest -q tests/test_memory_release_integration.py tests/test_memory_source_lookup.py tests/test_memory_lookup_followup.py tests/test_memory_source_delivery.py tests/test_session_source_lifecycle.py
```

The model-free tests use synthetic temporary databases and deterministic role
replies. They validate authority, read sets and lifecycle behavior, not semantic
model quality, live voice playback or a real user's memory database. Full locked
installation, desktop, wallpaper and AUIP qualification remain separate checks.
