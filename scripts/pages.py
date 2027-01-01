"""Build a local, independent gh-pages branch from a pristine main checkout."""
import argparse
import os
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
PAGES = "refs/heads/gh-pages"


def git(*args, env=None):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True, env=env).strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--include-showcase", action="store_true",
                        help="also copy the separate conference presentation and its poster")
    args = parser.parse_args()
    if git("branch", "--show-current") != "main" or git("status", "--porcelain", "--untracked-files=no"):
        raise SystemExit("Run from main with tracked changes committed. The build uses HEAD.")
    if "branch " + PAGES in git("worktree", "list", "--porcelain").splitlines():
        raise SystemExit("The gh-pages branch is checked out in another worktree.")
    if not (ROOT / "node_modules/playwright").is_dir():
        raise SystemExit("Install the gallery dependencies with npm ci.")
    repo = os.environ.get("GITHUB_REPOSITORY")
    if not repo:
        origin = git("remote", "get-url", "origin").removesuffix(".git")
        match = re.fullmatch(r"(?:https://github\.com/|git@github\.com:|ssh://git@github\.com/)([\w.-]+/[\w.-]+)", origin)
        if not match:
            raise SystemExit("Set GITHUB_REPOSITORY to owner/repository.")
        repo = match[1]
    if not re.fullmatch(r"[a-zA-Z0-9-]+/[a-zA-Z0-9_.-]+", repo):
        raise SystemExit("Invalid GitHub owner/repository.")
    source = git("rev-parse", "HEAD")
    previous = git("for-each-ref", "--format=%(objectname)", PAGES)
    git_dir = git("rev-parse", "--absolute-git-dir")
    with tempfile.TemporaryDirectory(prefix="htmaniml-site-") as tmp:
        build = Path(tmp) / "source"
        build.mkdir()
        # Neither ignored assets nor local experiments belong in the site.
        env = dict(os.environ, GIT_INDEX_FILE=str(Path(tmp) / "source.index"))
        git("read-tree", source, env=env)
        git("checkout-index", "--all", "--prefix=" + str(build) + "/", env=env)
        talk = Path("showcase/faster-inference-fewer-bytes.html")
        if not args.include_showcase:
            (build / talk).unlink(missing_ok=True)
        (build / "node_modules").symlink_to(ROOT / "node_modules", target_is_directory=True)
        subprocess.run(["npm", "run", "gallery"], cwd=build,
                       env=dict(os.environ, GITHUB_REPOSITORY=repo, HTMANIML_PAGES="1"), check=True)
        dist = build / "dist"
        html = (dist / "index.html").read_text()
        if (dist / talk).exists() != args.include_showcase or (str(talk) in html) != args.include_showcase:
            raise SystemExit("Unexpected conference feature in the gallery build or missing showcase.")
        if "https://github.com/" + repo not in html:
            raise SystemExit("The install link does not point to this repository.")
        if any(dist.rglob("*.zip")):
            raise SystemExit("Unexpected archive in the static site.")
        # Source releases have no checked-in talk HTML. Require each source to
        # produce a standalone document before adding hosted metadata.
        for folder in (build / "examples", build / "skills/htmaniml/examples"):
            for example in folder.glob("*.mjs"):
                output = dist / example.with_suffix(".html").name
                if not output.is_file() or 'id="motion-data"' not in output.read_text():
                    raise SystemExit(f"Missing standalone presentation for {example.name}.")
        subprocess.run(["node", "scripts/share.mjs"], cwd=build, check=True,
                       env=dict(os.environ, GITHUB_REPOSITORY=repo))
        (dist / ".nojekyll").touch()
        (dist / "LICENSE").write_bytes((build / "LICENSE").read_bytes())
        subprocess.run(["node", "--test", "tests/pages.mjs"], cwd=build, check=True,
                       env=dict(os.environ, GITHUB_REPOSITORY=repo))

        # An isolated index avoids switching the developer's current checkout.
        env = dict(os.environ, GIT_INDEX_FILE=str(Path(tmp) / "site.index"),
                   GIT_DIR=git_dir, GIT_WORK_TREE=str(dist))
        git("read-tree", "--empty", env=env)
        subprocess.run(["git", "add", "--force", "--all", "--", "."], cwd=dist, env=env, check=True)
        tree = git("write-tree", env=env)
        if previous and tree == git("rev-parse", previous + "^{tree}"):
            print("gh-pages is already up to date.")
            return
        parents = ["-p", previous] if previous else []
        commit = git("commit-tree", tree, *parents, "-m", f"Build gallery from main {source[:12]}")
        git("update-ref", PAGES, commit, previous or "0" * len(source))
        print(f"Prepared local gh-pages at {commit[:12]}. Review before pushing.")


if __name__ == "__main__":
    main()
