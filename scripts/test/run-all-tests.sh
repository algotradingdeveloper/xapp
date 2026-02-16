#!/usr/bin/env bash
set -euo pipefail

# Run all tests across all languages

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

EXIT_CODE=0

cd "$PROJECT_ROOT"

log_info "Running all tests..."

# Python
if [ -f "requirements.txt" ] || [ -f "pyproject.toml" ]; then
    log_info "Running Python tests with pytest..."
    if command -v pytest &> /dev/null; then
        if ! pytest --cov=src --cov-report=term --cov-report=html; then
            log_error "Python tests failed"
            EXIT_CODE=1
        fi
    else
        log_warn "pytest not found, skipping Python tests"
    fi
fi

# TypeScript/JavaScript
if [ -f "package.json" ]; then
    log_info "Running TypeScript/JavaScript tests..."
    if command -v npm &> /dev/null; then
        if ! npm test; then
            log_error "TypeScript/JavaScript tests failed"
            EXIT_CODE=1
        fi
    else
        log_warn "npm not found, skipping TypeScript tests"
    fi
fi

# C#
if find . -name "*.csproj" -o -name "*.sln" | grep -q .; then
    log_info "Running C# tests..."
    if command -v dotnet &> /dev/null; then
        if ! dotnet test --logger "console;verbosity=normal"; then
            log_error "C# tests failed"
            EXIT_CODE=1
        fi
    else
        log_warn "dotnet not found, skipping C# tests"
    fi
fi

# Rust
if [ -f "Cargo.toml" ]; then
    log_info "Running Rust tests..."
    if command -v cargo &> /dev/null; then
        if ! cargo test --all-features; then
            log_error "Rust tests failed"
            EXIT_CODE=1
        fi
    else
        log_warn "cargo not found, skipping Rust tests"
    fi
fi

# Go
if [ -f "go.mod" ]; then
    log_info "Running Go tests..."
    if command -v go &> /dev/null; then
        if ! go test -v -race -coverprofile=coverage.txt ./...; then
            log_error "Go tests failed"
            EXIT_CODE=1
        fi
    else
        log_warn "go not found, skipping Go tests"
    fi
fi

if [ $EXIT_CODE -eq 0 ]; then
    log_info "All tests passed!"
else
    log_error "Some tests failed"
fi

exit $EXIT_CODE
