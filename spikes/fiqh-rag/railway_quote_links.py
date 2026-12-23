"""Points the Railway service fiqh-agent at a new quote-link store and redeploys it (fiqh-links.yml). Uses Railway's
public GraphQL API with a project token (RAILWAY_TOKEN, scoped to the production environment); the project and
environment come from the token, the service is found by name. Never prints a variable's value.

    uv run python railway_quote_links.py check              token works, service found, current store sha256 printed
    uv run python railway_quote_links.py current-sha        prints QUOTE_LINKS_SHA256 only (a hash, not a secret)
    uv run python railway_quote_links.py deploy SHA256      reads QUOTE_LINKS_URL from the environment, sets both
                                                            variables, redeploys, waits for SUCCESS
"""

import os
import sys
import time

import httpx

RETRIES = 8
API = "https://backboard.railway.com/graphql/v2"
SERVICE = "fiqh-agent"
DONE = {"SUCCESS", "FAILED", "CRASHED", "REMOVED", "SKIPPED"}


def gql(query: str, variables: dict | None = None) -> dict:
    for attempt in range(1, RETRIES + 1):  # timeouts, 429 and 5xx retried with a growing pause
        try:
            reply = httpx.post(API, json={"query": query, "variables": variables or {}}, timeout=60,
                               headers={"Project-Access-Token": os.environ["RAILWAY_TOKEN"]})  # fmt: skip
            if reply.status_code != 429 and reply.status_code < 500:
                break
        except httpx.TransportError:
            if attempt == RETRIES:
                raise
        if attempt == RETRIES:
            break
        time.sleep(10 * attempt)
    reply.raise_for_status()
    body = reply.json()
    if body.get("errors"):
        raise RuntimeError(f"Railway API: {[e.get('message') for e in body['errors']]}")
    return body["data"]


def ids() -> tuple[str, str, str]:
    token = gql("query { projectToken { projectId environmentId } }")["projectToken"]
    project, env = token["projectId"], token["environmentId"]
    services = gql("query($id: String!) { project(id: $id) { services { edges { node { id name } } } } }", {"id": project})
    found = [e["node"]["id"] for e in services["project"]["services"]["edges"] if e["node"]["name"] == SERVICE]
    if len(found) != 1:
        raise RuntimeError(f"service {SERVICE}: {len(found)} found")
    return project, env, found[0]


def variables(project: str, env: str, service: str) -> dict:
    query = "query($p: String!, $e: String!, $s: String) { variables(projectId: $p, environmentId: $e, serviceId: $s) }"
    return gql(query, {"p": project, "e": env, "s": service})["variables"]


def latest_deployment(project: str, env: str, service: str) -> dict | None:
    query = """query($p: String!, $e: String!, $s: String!) {
      deployments(first: 1, input: {projectId: $p, environmentId: $e, serviceId: $s}) { edges { node { id status } } } }"""
    edges = gql(query, {"p": project, "e": env, "s": service})["deployments"]["edges"]
    return edges[0]["node"] if edges else None


def deploy(sha: str) -> int:
    project, env, service = ids()
    before = latest_deployment(project, env, service)
    upsert = """mutation($input: VariableCollectionUpsertInput!) { variableCollectionUpsert(input: $input) }"""
    gql(upsert, {"input": {"projectId": project, "environmentId": env, "serviceId": service, "skipDeploys": True,
                           "variables": {"QUOTE_LINKS_URL": os.environ["QUOTE_LINKS_URL"], "QUOTE_LINKS_SHA256": sha}}})  # fmt: skip
    print("variables set: QUOTE_LINKS_URL, QUOTE_LINKS_SHA256")
    gql("mutation($e: String!, $s: String!) { serviceInstanceRedeploy(environmentId: $e, serviceId: $s) }",
        {"e": env, "s": service})  # fmt: skip
    print("redeploy requested")
    for _ in range(60):  # up to 30 min
        time.sleep(30)
        now = latest_deployment(project, env, service)
        if now and (not before or now["id"] != before["id"]) and now["status"] in DONE:
            print(f"deployment {now['id'][:8]}: {now['status']}")
            return 0 if now["status"] == "SUCCESS" else 1
    print("deployment did not finish in 30 min", file=sys.stderr)
    return 1


def main(argv: list[str]) -> int:
    if argv[:1] == ["check"]:
        project, env, service = ids()
        have = variables(project, env, service)
        print(f"{SERVICE} found; QUOTE_LINKS_SHA256 {have.get('QUOTE_LINKS_SHA256', '(not set)')}; "
              f"FIQH_QUOTE_LINKS {'set' if have.get('FIQH_QUOTE_LINKS') else 'not set'}")  # fmt: skip
        return 0
    if argv[:1] == ["current-sha"]:
        print(variables(*ids()).get("QUOTE_LINKS_SHA256", ""))
        return 0
    if argv[:1] == ["deploy"] and len(argv) == 2:
        return deploy(argv[1])
    print(__doc__, file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
