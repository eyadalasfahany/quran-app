"""workflow_dump.py: the T4 comparison and the B5 guard scan, on small inline workflows (plan step Q0)."""

import copy
import json
import importlib.util
from pathlib import Path

import pytest

TOOL = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("workflow_dump", TOOL / "scripts" / "workflow_dump.py")
wd = importlib.util.module_from_spec(spec)
spec.loader.exec_module(wd)

BASE = """
name: x
on:
  workflow_dispatch:
    inputs:
      source: {required: true, default: mp3quran, type: string}
      chunks: {required: false, default: "6", description: old, type: string}
jobs:
  plan:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - name: Validate inputs and plan
        id: plan
        env:
          SOURCE: ${{ inputs.source }}
        run: echo plan
  align:
    needs: plan
    if: ${{ needs.plan.result == 'success' }}
    runs-on: ubuntu-latest
    timeout-minutes: 300
    steps:
      - name: Ingest
        if: ${{ inputs.source == 'mp3quran' }}
        run: echo mp3quran
      - name: Ingest other
        if: ${{ inputs.source == 'way2quran' }}
        run: echo way2quran
      - name: Test
        run: echo test
"""


def doc(text=BASE):
    return wd.parse(text)


def edited(fn):
    d = copy.deepcopy(doc())
    fn(d)
    return d


def test_identical_workflows_have_no_differences():
    assert wd.compare(doc(), doc()) == ([], [])


def test_allowed_changes_are_reported_but_not_failures():
    def change(d):
        inputs = d[True]["workflow_dispatch"]["inputs"]
        inputs["chunks"].update(default="", description="new")
        inputs["quality"] = {"type": "boolean"}
        inputs["calibrate"] = {"type": "boolean"}
        d["jobs"]["plan"]["steps"][0]["env"].update(QUALITY="x", CALIBRATE="y")
        d["jobs"]["align"]["steps"][1]["run"] = "echo changed way2quran step"
        d["jobs"]["align"]["steps"].append({"name": "New", "if": "${{ inputs.source == 'way2quran' }}", "run": "x"})

    bad, allowed = wd.compare(doc(), edited(change))
    assert bad == []
    assert len(allowed) == 6


@pytest.mark.parametrize("change", [
    lambda d: d["jobs"]["align"].update(timeout_minutes=1) or d["jobs"]["align"].update({"timeout-minutes": 1}),
    lambda d: d["jobs"]["align"].update({"if": "${{ true }}"}),
    lambda d: d["jobs"]["align"].update({"needs": []}),
    lambda d: d["jobs"]["align"]["steps"][0].update(run="echo other"),
    lambda d: d["jobs"]["align"]["steps"][2].update(run="echo other"),
    lambda d: d["jobs"]["align"]["steps"].pop(0),
    lambda d: d["jobs"]["align"]["steps"].append({"name": "Extra", "run": "x"}),
    lambda d: d["jobs"]["plan"]["steps"][0]["env"].update(OTHER="x"),
    lambda d: d[True]["workflow_dispatch"]["inputs"]["source"].update(default="way2quran"),
    lambda d: d[True]["workflow_dispatch"]["inputs"].update(extra={"type": "string"}),
    lambda d: d["jobs"].pop("align"),
])
def test_any_other_change_fails(change):
    bad, _ = wd.compare(doc(), edited(change))
    assert bad


def test_a_step_that_becomes_way2quran_guarded_fails():
    def change(d):
        d["jobs"]["align"]["steps"][2]["if"] = "${{ inputs.source == 'way2quran' }}"

    bad, _ = wd.compare(doc(), edited(change))
    assert any("Test" in line for line in bad)


def test_guards_pass_when_markers_sit_in_way2quran_steps():
    def change(d):
        d["jobs"]["align"]["steps"][1]["run"] = "tool --quality --calibrate hf-asr-x w2q_y way2quran-exclude"

    assert wd.guard_violations(edited(change)) == []


@pytest.mark.parametrize("marker", wd.MARKERS)
def test_guards_flag_a_marker_in_an_unguarded_or_mp3quran_step(marker):
    for index in (0, 2):
        def change(d):
            d["jobs"]["align"]["steps"][index]["run"] = f"tool {marker}"

        assert len(wd.guard_violations(edited(change))) == 1


def test_the_committed_workflow_is_identical_to_itself_and_passes_the_guards():
    committed = doc((wd.REPO / wd.WORKFLOW).read_text(encoding="utf-8"))
    assert wd.compare(committed, committed) == ([], [])
    assert wd.guard_violations(committed) == []


# ADR 0124 (Itqan): the itqan guard, the allowed differences and the secret placement of the real workflow.

ITQAN = "${{ inputs.source == 'itqan' }}"


def test_a_step_guarded_for_itqan_may_carry_the_way2quran_markers():
    def change(d):
        d["jobs"]["align"]["steps"].append({"name": "Itqan gate", "if": ITQAN, "run": "w2q_gate.py --quality"})

    assert wd.guard_violations(edited(change)) == []


def test_an_itqan_guarded_step_is_outside_the_comparison():
    def change(d):
        d["jobs"]["align"]["steps"].insert(0, {"name": "Itqan only", "if": ITQAN, "run": "x"})

    assert wd.compare(doc(), edited(change)) == ([], [])


def test_the_source_option_itqan_is_allowed_and_another_option_is_not():
    def add_itqan(d):
        d[True]["workflow_dispatch"]["inputs"]["source"]["options"] = ["mp3quran", "way2quran", "itqan"]

    base = copy.deepcopy(doc())
    base[True]["workflow_dispatch"]["inputs"]["source"]["options"] = ["mp3quran", "way2quran"]
    bad, allowed = wd.compare(base, edited(add_itqan))
    assert bad == [] and "input source: option itqan added" in allowed

    def reorder(d):
        d[True]["workflow_dispatch"]["inputs"]["source"]["options"] = ["way2quran", "mp3quran", "itqan"]

    bad, _ = wd.compare(base, edited(reorder))
    assert any("input source: differs" in line for line in bad)


def test_the_plan_quality_env_value_may_change_and_other_env_may_not():
    base = copy.deepcopy(doc())
    base["jobs"]["plan"]["steps"][0]["env"]["QUALITY"] = "${{ inputs.source == 'way2quran' && inputs.quality }}"

    def change(d):
        d["jobs"]["plan"]["steps"][0]["env"]["QUALITY"] = "${{ inputs.source != 'mp3quran' && inputs.quality }}"

    bad, allowed = wd.compare(base, edited(change))
    assert bad == [] and "job plan, step 'Validate inputs and plan': env QUALITY changed" in allowed

    def other(d):
        d["jobs"]["plan"]["steps"][0]["env"]["SOURCE"] = "changed"

    bad, _ = wd.compare(base, edited(other))
    assert bad


def test_the_upload_name_may_change_and_other_with_values_may_not():
    def base_with(d):
        d["jobs"]["align"]["steps"].append({"name": "Upload hand-off", "with": {"name": "old", "path": "p"}})

    base = edited(base_with)

    def change(d):
        base_with(d)
        d["jobs"]["align"]["steps"][-1]["with"]["name"] = "new"

    bad, allowed = wd.compare(base, edited(change))
    assert bad == [] and "job align, step 'Upload hand-off': with.name changed" in allowed

    def path(d):
        base_with(d)
        d["jobs"]["align"]["steps"][-1]["with"]["path"] = "other"

    bad, _ = wd.compare(base, edited(path))
    assert any("Upload hand-off" in line for line in bad)


def test_the_committed_workflow_checks_against_head_with_only_the_allowed_differences():
    try:
        head = wd.parse(wd.read_ref("HEAD"))
    except SystemExit:
        pytest.skip("git or the HEAD workflow is not available")
    bad, _ = wd.compare(head, wd.parse((wd.REPO / wd.WORKFLOW).read_text(encoding="utf-8")))
    assert bad == []


def workflow():
    return wd.parse((wd.REPO / wd.WORKFLOW).read_text(encoding="utf-8"))


def secret_steps(doc_, name):
    found = []
    for job, body in doc_["jobs"].items():
        for index, step in enumerate(body.get("steps", [])):
            if name in json.dumps(step):
                found.append((job, index))
    return found


@pytest.mark.parametrize("name", ["secrets.R2_ACCESS_KEY_ID", "secrets.R2_SECRET_ACCESS_KEY", "secrets.R2_ACCOUNT_ID",
                                  "secrets.HF_TOKEN", "secrets.ITQAN_API_KEY"])
def test_secrets_sit_only_in_align_steps(name):
    found = secret_steps(workflow(), name)
    assert found, f"{name} is not used anywhere"
    assert {job for job, _ in found} == {"align"}


def test_the_align_job_runs_in_the_production_environment_only():
    doc_ = workflow()
    assert doc_["jobs"]["align"]["environment"] == "taybah-app / production"
    for job in ("plan", "finalize"):
        assert "environment" not in doc_["jobs"][job]


def test_the_itqan_key_appears_in_no_run_text():
    for job, body in workflow()["jobs"].items():
        for step in body.get("steps", []):
            run = str(step.get("run", ""))
            assert "ITQAN_API_KEY" not in run, (job, step.get("name"))
            assert "set -x" not in run and "printenv" not in run, (job, step.get("name"))
            assert not any(line.strip() in ("env", "export -p") for line in run.splitlines()), (job, step.get("name"))


def test_every_push_step_refuses_the_default_branch_and_pushes_its_own_branch_only():
    for job, body in workflow()["jobs"].items():
        for step in body.get("steps", []):
            run = str(step.get("run", ""))
            if "git push" not in run:
                continue
            assert 'git push origin "$BRANCH"' in run, step.get("name")
            assert "refusing to push to the default branch" in run, step.get("name")
            assert "git push origin main" not in run


def test_a_copy_of_the_real_workflow_with_quality_in_an_unguarded_step_fails_the_guards():
    copy_doc = copy.deepcopy(workflow())
    unguarded = next(s for s in copy_doc["jobs"]["finalize"]["steps"] if "if" not in s)
    unguarded["run"] = "tool --quality"
    assert any("'--quality'" in line for line in wd.guard_violations(copy_doc))
    assert wd.guard_violations(workflow()) == []


@pytest.mark.parametrize("marker", ["--riwayah-key", "RIWAYAH", "RIWAYAT_MAP"])
def test_riwayah_text_sits_only_in_itqan_guarded_steps(marker):
    for job, body in workflow()["jobs"].items():
        for step in body.get("steps", []):
            if marker in json.dumps(step):
                assert "inputs.source == 'itqan'" in str(step.get("if", "")), (job, step.get("name"))
