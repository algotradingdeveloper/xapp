# Contributing to Multi-Agent Framework

Thank you for your interest in contributing to this project! This document provides guidelines and instructions for contributing.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Process](#development-process)
- [Coding Standards](#coding-standards)
- [Commit Guidelines](#commit-guidelines)
- [Pull Request Process](#pull-request-process)
- [Testing Guidelines](#testing-guidelines)
- [Documentation](#documentation)
- [Issue Reporting](#issue-reporting)

## Code of Conduct

This project adheres to a Code of Conduct that all contributors are expected to follow. Please read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before contributing.

## Getting Started

### Prerequisites

1. Read the [README.md](README.md) and [SETUP.md](SETUP.md)
2. Set up your development environment (Dev Container recommended)
3. Familiarize yourself with the architecture ([docs/architecture/](docs/architecture/))
4. Review existing code and patterns

### First Time Setup

```bash
# Clone the repository
git clone <repository-url>
cd <project-directory>

# Open in Dev Container (recommended)
code .
# Then: Cmd+Shift+P -> "Dev Containers: Reopen in Container"

# Or set up locally
./scripts/build/install-deps.sh
cp .env.example .env
# Edit .env with your configuration

# Start infrastructure
docker-compose up -d

# Run tests to verify setup
./scripts/test/run-all-tests.sh
```

## Development Process

### Branching Strategy

We use Git Flow:

- `main` - Production-ready code, protected
- `develop` - Integration branch, default branch
- `feature/*` - New features
- `fix/*` - Bug fixes
- `refactor/*` - Code refactoring
- `docs/*` - Documentation updates
- `test/*` - Test improvements

### Workflow

1. **Create an issue** describing the change (if one doesn't exist)
2. **Assign yourself** to the issue
3. **Create a branch** from `develop`:
   ```bash
   git checkout develop
   git pull origin develop
   git checkout -b feature/issue-123-add-feature
   ```
4. **Make your changes** following coding standards
5. **Write/update tests**
6. **Update documentation**
7. **Commit your changes** with conventional commits
8. **Push and create PR** to `develop`
9. **Address review feedback**
10. **Squash and merge** after approval

## Coding Standards

### General Principles

- **DRY (Don't Repeat Yourself)**: Avoid code duplication
- **SOLID Principles**: Follow object-oriented design principles
- **KISS (Keep It Simple)**: Prefer simple solutions
- **YAGNI (You Aren't Gonna Need It)**: Don't add functionality until needed
- **Boy Scout Rule**: Leave code cleaner than you found it

### Language-Specific Standards

#### Python
- Follow PEP 8 style guide
- Use type hints for all functions
- Maximum line length: 120 characters
- Use Black for formatting: `black .`
- Use flake8 for linting: `flake8 src/`
- Use mypy for type checking: `mypy src/`
- Docstrings: Google style

```python
from typing import List, Optional

def process_data(
    data: List[str],
    max_items: int = 100,
    filter_empty: bool = True
) -> Optional[List[str]]:
    """Process a list of data items.

    Args:
        data: List of strings to process
        max_items: Maximum number of items to process
        filter_empty: Whether to filter out empty strings

    Returns:
        Processed list of strings, or None if input is empty

    Raises:
        ValueError: If max_items is negative
    """
    if not data:
        return None
    # Implementation
```

#### TypeScript
- Strict mode enabled
- No `any` types (use `unknown` if truly needed)
- Maximum line length: 100 characters
- Use ESLint: `npm run lint`
- Use Prettier: `npm run format`

```typescript
interface DataProcessor {
  process(data: string[]): Promise<string[]>;
}

async function processData(
  data: string[],
  maxItems: number = 100
): Promise<string[]> {
  // Implementation
}
```

#### C#
- Follow Microsoft C# conventions
- Use async/await for I/O
- XML documentation comments
- Maximum line length: 120

```csharp
/// <summary>
/// Processes a list of data items.
/// </summary>
/// <param name="data">The data to process</param>
/// <param name="maxItems">Maximum items to process</param>
/// <returns>Processed data</returns>
public async Task<List<string>> ProcessDataAsync(
    List<string> data,
    int maxItems = 100)
{
    // Implementation
}
```

#### C++
- Modern C++ (C++17 or later)
- Use smart pointers, avoid raw pointers
- RAII for resource management
- Doxygen-style comments

```cpp
/**
 * @brief Processes a vector of data items
 * @param data Vector of strings to process
 * @param max_items Maximum number of items
 * @return Processed vector
 */
std::vector<std::string> processData(
    const std::vector<std::string>& data,
    size_t max_items = 100);
```

#### Rust
- Use rustfmt: `cargo fmt`
- Use clippy: `cargo clippy`
- Avoid `unwrap()` in production code
- Use Result for error handling

```rust
/// Processes a vector of data items.
///
/// # Arguments
/// * `data` - Vector of strings to process
/// * `max_items` - Maximum number of items
///
/// # Returns
/// Processed vector or error
pub fn process_data(
    data: Vec<String>,
    max_items: usize,
) -> Result<Vec<String>, ProcessError> {
    // Implementation
}
```

#### Go
- Use gofmt: `gofmt -w .`
- Use go vet: `go vet ./...`
- Handle all errors explicitly
- Standard Go doc comments

```go
// ProcessData processes a slice of data items.
// It returns the processed data or an error.
func ProcessData(data []string, maxItems int) ([]string, error) {
    // Implementation
}
```

### Security Standards

1. **Never commit secrets**: Use environment variables or secret managers
2. **Validate all inputs**: Especially at system boundaries
3. **Use prepared statements**: For all database queries
4. **Sanitize outputs**: Prevent XSS and injection attacks
5. **Implement rate limiting**: On all public endpoints
6. **Use HTTPS/TLS**: For all external communication
7. **Follow least privilege**: In access controls
8. **Keep dependencies updated**: Regular security updates

## Commit Guidelines

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

### Types

- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation only
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Adding or updating tests
- `chore`: Maintenance tasks
- `perf`: Performance improvements
- `ci`: CI/CD changes
- `build`: Build system changes

### Examples

```
feat(agents): add data processing agent

Implements a new agent for processing incoming data streams.
Includes validation, transformation, and error handling.

Closes #123
```

```
fix(core): resolve memory leak in message handler

The message handler was not properly releasing resources after
processing. This commit ensures proper cleanup.

Fixes #456
```

### Commit Best Practices

- Keep commits atomic (one logical change)
- Write clear, descriptive messages
- Reference issues/PRs when applicable
- Don't commit broken code
- Run tests before committing

## Pull Request Process

### Before Submitting

- [ ] Code follows style guidelines
- [ ] All tests pass locally
- [ ] New tests added for new features
- [ ] Documentation updated
- [ ] No new warnings or errors
- [ ] Security implications considered
- [ ] Performance impact assessed
- [ ] CHANGELOG.md updated (for user-facing changes)

### PR Template

Use the provided PR template and fill out all sections:

1. **Description**: What changes does this PR introduce?
2. **Type of Change**: Bug fix, feature, refactoring, etc.
3. **Related Issues**: Link to related issues
4. **Testing**: How was this tested?
5. **Checklist**: Complete all items

### Review Process

1. **Automated checks**: CI/CD pipeline must pass
2. **Code review**: At least one approval required
3. **Security review**: For security-related changes
4. **Documentation review**: For user-facing changes
5. **Performance review**: For performance-critical code

### After Approval

- Squash commits if needed
- Ensure CI passes one final time
- Merge to develop (or main for hotfixes)
- Delete feature branch
- Close related issues

## Testing Guidelines

### Test Coverage

- Aim for >80% code coverage
- 100% coverage for critical paths
- All public APIs must have tests
- Include edge cases and error conditions

### Test Structure

```python
# Python example
class TestDataProcessor:
    """Tests for DataProcessor class."""

    def test_process_valid_data(self):
        """Test processing with valid data."""
        # Arrange
        processor = DataProcessor()
        data = ["item1", "item2"]

        # Act
        result = processor.process(data)

        # Assert
        assert len(result) == 2
        assert result[0] == "processed_item1"

    def test_process_empty_data(self):
        """Test processing with empty data."""
        processor = DataProcessor()
        result = processor.process([])
        assert result == []

    def test_process_invalid_data_raises_error(self):
        """Test that invalid data raises appropriate error."""
        processor = DataProcessor()
        with pytest.raises(ValueError):
            processor.process(None)
```

### Test Types

1. **Unit Tests**: Test individual components
2. **Integration Tests**: Test component interactions
3. **E2E Tests**: Test complete workflows
4. **Performance Tests**: Benchmark critical operations
5. **Security Tests**: Test security controls

## Documentation

### Code Documentation

- Document all public APIs
- Include usage examples
- Document edge cases and limitations
- Explain "why", not just "what"

### Project Documentation

When changing functionality:
- Update relevant documentation in `docs/`
- Update API documentation
- Update architecture diagrams if needed
- Update CLAUDE.md if it affects development workflow

### Documentation Standards

- Use clear, concise language
- Include code examples
- Keep examples up to date
- Use diagrams where helpful

## Issue Reporting

### Bug Reports

Use the bug report template and include:
- Clear description of the issue
- Steps to reproduce
- Expected vs actual behavior
- Environment details
- Logs and screenshots
- Possible solution (if known)

### Feature Requests

Use the feature request template and include:
- Clear description of the feature
- Problem it solves
- Proposed solution
- Alternative solutions considered
- Use cases
- Priority level

### Agent Implementation

Use the agent implementation template for new agents.

## Code Review Guidelines

### As a Reviewer

- Be respectful and constructive
- Focus on the code, not the person
- Explain your reasoning
- Suggest improvements, don't just criticize
- Approve when satisfied, don't nitpick
- Review promptly (within 24 hours)

### As an Author

- Respond to all comments
- Don't take feedback personally
- Ask for clarification if needed
- Make requested changes
- Re-request review after changes
- Thank reviewers

## Release Process

1. Create release branch from develop
2. Update version numbers
3. Update CHANGELOG.md
4. Run full test suite
5. Create PR to main
6. After merge, tag release
7. Deploy to production
8. Merge back to develop

## Questions?

- Check existing issues and documentation
- Ask in team chat
- Create a discussion issue
- Contact maintainers

## License

By contributing, you agree that your contributions will be licensed under the same license as the project (Proprietary/Closed Source).

---

Thank you for contributing! 🎉
