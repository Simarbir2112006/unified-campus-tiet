"""Copy local uploads to same-named private S3 keys without changing DB paths.

Dry-run by default. Set IMAGE_STORAGE_BACKEND=s3 and the S3 environment
variables, then pass ``--apply`` to upload files.
"""

import argparse

from app.core.storage import migrate_local_uploads_to_s3


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Upload files to S3-compatible storage (default is a dry run).")
    args = parser.parse_args()
    summary = migrate_local_uploads_to_s3(apply=args.apply)
    action = "Uploaded" if args.apply else "Would upload"
    print(f"{action} {summary['uploaded']} image(s); skipped {summary['skipped']} existing object(s).")


if __name__ == "__main__":
    main()
