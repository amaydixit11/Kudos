# /// script
# dependencies = ["mcp>=1.2,<2", "httpx"]
# ///
"""MCP server for Kudos: lets any MCP client use the app as one logged-in user.

Env: KUDOS_TOKEN (that user's access token), KUDOS_API (default http://localhost:8180/api/v1).
"""
import os
from typing import Literal

import httpx
from mcp.server.fastmcp import FastMCP
from mcp.server.fastmcp.exceptions import ToolError

mcp = FastMCP("kudos")
http = httpx.Client(
    base_url=os.environ.get("KUDOS_API", "http://localhost:8180/api/v1"),
    headers={"Authorization": f"Bearer {os.environ['KUDOS_TOKEN']}"},
    timeout=30,
)


def call(method: str, path: str, **kw) -> dict:
    r = http.request(method, path, **kw)
    body = r.json() if "json" in r.headers.get("content-type", "") else {}
    if r.is_error:
        why = "; ".join(d["message"] for d in body.get("details") or []) or body.get("message") or r.text
        raise ToolError(f"{why} (HTTP {r.status_code})")
    return body


@mcp.tool()
def my_wallet() -> dict:
    """Your token balance, and what your next post and comment will cost (some are free each day)."""
    balance = call("GET", "/tokens/balance")
    post, comment = call("GET", "/tokens/post-cost"), call("GET", "/tokens/comment-cost")
    return {"tokens": round(float(balance["token_balance"]), 2),
            "next_post_costs": 0 if post.get("is_free") else post.get("cost"),
            "next_comment_costs": 0 if comment.get("is_free") else comment.get("cost")}


@mcp.tool()
def read_feed(sort: Literal["hot", "new", "most_tokens"] = "hot", limit: int = 15) -> list[dict]:
    """Read posts. Shows how many tokens each has received so far."""
    sort_by = {"hot": "visibility_score", "new": "created_at", "most_tokens": "tokens"}[sort]
    posts = call("GET", "/feed/global", params={"sort_by": sort_by, "limit": max(1, min(limit, 50)), "queue_levels": "0,1,2"})
    return [{"post_id": p["post_id"], "by": p["username"], "text": p["content"],
             "tokens": round(float(p.get("total_tokens_received") or 0), 2), "comments": p.get("comments_count", 0),
             "you_already_gave": bool(p.get("has_spent"))}
            for p in posts.get("posts", [])]


@mcp.tool()
def read_comments(post_id: str) -> list[dict]:
    """Read the comments on a post."""
    found = call("GET", f"/posts/{post_id}/comments")
    return [{"comment_id": c["comment_id"], "by": c["author"]["username"], "text": c["content"]}
            for c in found.get("comments", [])]


@mcp.tool()
def give_tokens(target_id: str, amount: int, target_type: Literal["post", "comment"] = "post") -> dict:
    """Give 1 to 10 of your own tokens to a post or comment. Its author gets 60%, the community pool 40%.
    You can do this once per post or comment, and never on your own."""
    if not 1 <= amount <= 10:
        raise ToolError("amount must be 1 to 10")
    r = call("POST", "/tokens/spend", json={"target_type": target_type, "target_id": target_id, "amount": amount})
    return {"gave": amount, "tokens_left": round(float(r["new_balance"]), 2)}


@mcp.tool()
def write_post(text: str) -> dict:
    """Publish a post (max 2000 characters). One a day is free, then 1 token each."""
    r = call("POST", "/posts", json={"content": text})
    return {"post_id": r["post_id"]}


@mcp.tool()
def write_comment(post_id: str, text: str) -> dict:
    """Comment on a post (max 1000 characters). Two a day are free, then half a token each."""
    call("POST", f"/posts/{post_id}/comments", json={"content": text})
    return {"commented": True}


if __name__ == "__main__":
    mcp.run()
