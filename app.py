"""Local development launcher."""
import argparse

import uvicorn


def main():
    parser = argparse.ArgumentParser(description="Run Meridian Analytics locally")
    parser.add_argument("--port", type=int, default=3001)
    args = parser.parse_args()
    uvicorn.run("main:app", host="127.0.0.1", port=args.port)


if __name__ == "__main__":
    main()
