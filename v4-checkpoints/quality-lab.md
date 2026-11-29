# V4 quality lab

Product team owns surface-wind-v4-autonomous and release. This lab uses experiment/wind-v4-quality-lab only; no product branch writes, merges, CI dispatches, release changes or shared automation changes. Review product HEAD read-only. Deliver reproducible findings and suggested patches for product owner review. No automatic Codex launches or additional spending. Avoid private project details.

First experiment: static audit of retained forecast markers, stale state, model switching and request races. Record baseline SHA, evidence, severity, proposed test and measured time. Prefer local/static checks before consuming CI. Stop experiments that do not improve release quality or time.
