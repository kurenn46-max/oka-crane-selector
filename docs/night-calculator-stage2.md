# NIGHT calculator stage 2
Baseline tournament run 46204195900: Qwen2.5-coder 3B 480/480, direct mean 6.2285s, decomposed 7.024s. Gemma4 E4B 420/480, direct mean 32.3625s, decomposed 89.3885s. Gemma division returned None on zero instead of raising; rejected by restricted AST. Other two jobs still running at checkpoint. Do not duplicate tournament.
## Next independent acceptance gate
Generate calculator state machine, not just arithmetic functions. Compare identical task with direct prompt, explicit contract, and failure-feedback repair. Keep model output separate from Night-authored code. Run untrusted generated code only in isolated no-secret, no-network sandbox with resource limits; if unavailable use restricted interpreter and report limitation.
Public interface: new calculator, press(key), display string. Sequential operations, decimal entry, sign, percent as unary divide by 100, clear, backspace, error recovery. Explicit sequential rather than precedence semantics.
Acceptance sequences (each starts fresh):
- 1 2 + 3 = -> 15
- 0 . 1 + 0 . 2 = -> 0.3
- 8 / 0 = -> Error; then 7 -> 7
- 2 + 3 * 4 = -> 20
- 5 0 % -> 0.5
- 8 +/- -> -8
- 1 2 3 backspace -> 12
- 9 + AC -> 0
- 1 . 2 . 3 -> 1.23
- 7 - 9 = -> -2
Keep hidden randomized cases independent of prompts. Test APK UI separately. Record actual model tag, inference time, memory, attempts, pass count, run ID, SHA. No claim of complete app generation until AI-authored UI and build are independently verified.
Research SmallCode and Little Coder source and license before adopting; compare simplified tools and feedback against baseline, not assumed improvements.
