# GitHub Copilot Instructions

## Project Context
This is a multi-agent framework project supporting Python, TypeScript/JavaScript, C#, C++, Rust, and Go. The system is designed for large-scale, production deployments with emphasis on reliability, security, and maintainability.

## Code Generation Guidelines

### Architecture Awareness
- This project uses a multi-agent architecture where each agent has specific responsibilities
- Agents communicate through message passing and event-driven patterns
- Check `/src/agents/` for existing agent implementations before creating new ones
- Review `/docs/architecture/` for system design decisions

### Security First
- Never generate code that includes hardcoded credentials, API keys, or secrets
- Always validate and sanitize inputs from external sources
- Use parameterized queries for database operations
- Implement proper authentication and authorization checks
- Handle errors without exposing internal system details

### Multi-Language Support
When working with different languages:
- **Python**: Use type hints, follow PEP 8, prefer async/await for I/O operations
- **TypeScript**: Use strict mode, define interfaces for data structures, avoid `any` type
- **C#**: Use async/await, implement IDisposable for resources, use nullable reference types
- **C++**: Use modern C++ (17+), smart pointers, RAII patterns
- **Rust**: Use Result for error handling, avoid unwrap() in production, leverage ownership system
- **Go**: Handle errors explicitly, use goroutines judiciously, keep interfaces small

### Testing
- Generate unit tests alongside implementation code
- Include edge cases and error conditions in tests
- Use appropriate testing frameworks for each language:
  - Python: pytest
  - TypeScript/JavaScript: Jest
  - C#: xUnit or NUnit
  - C++: Google Test
  - Rust: built-in test framework
  - Go: built-in testing package

### Documentation
- Add docstrings/comments for public APIs and complex logic
- Use language-specific documentation formats:
  - Python: Google-style or NumPy-style docstrings
  - TypeScript: TSDoc
  - C#: XML documentation comments
  - C++: Doxygen
  - Rust: rustdoc comments
  - Go: standard Go doc comments

### Agent Development
When creating or modifying agents:
- Define clear agent responsibilities and boundaries
- Implement proper lifecycle management (init, run, shutdown)
- Add comprehensive logging with context
- Handle failures gracefully with retry logic where appropriate
- Document agent communication protocols

### Configuration Management
- Use environment variables for deployment-specific configuration
- Store default configurations in `/src/config/`
- Validate all configuration values at startup
- Support multiple environments (dev, staging, production)

### Error Handling
- Use language-appropriate error handling patterns
- Log errors with sufficient context for debugging
- Implement retry logic for transient failures
- Provide meaningful error messages
- Don't swallow exceptions silently

### Performance Considerations
- Use connection pooling for database and external service connections
- Implement caching where appropriate
- Use async/await for I/O-bound operations
- Profile before optimizing
- Set appropriate timeouts for all external calls

### Code Organization
- Follow the established project structure
- Place agent code in `/src/agents/`
- Place shared utilities in `/src/utils/`
- Place core framework code in `/src/core/`
- Place service integrations in `/src/services/`

### Deployment Awareness
- Generated code should work in containerized environments
- Consider resource constraints (memory, CPU)
- Support graceful shutdown for Kubernetes deployments
- Implement health check endpoints
- Use structured logging for log aggregation

### Dependencies
- Prefer well-maintained, popular libraries
- Check if functionality already exists in the codebase before adding dependencies
- Consider security implications of new dependencies
- Use specific version ranges in dependency files

### Git and Version Control
- Follow conventional commit message format
- Keep changes focused and atomic
- Update documentation when changing behavior
- Add appropriate comments for complex logic

## Common Patterns

### Agent Message Handling
```python
# Python example
async def handle_message(self, message: AgentMessage) -> AgentResponse:
    try:
        # Validate message
        # Process message
        # Return response
    except Exception as e:
        logger.error(f"Failed to handle message: {e}", exc_info=True)
        raise
```

### Configuration Loading
```typescript
// TypeScript example
interface AgentConfig {
  name: string;
  maxRetries: number;
  timeout: number;
}

function loadConfig(): AgentConfig {
  // Load from environment or config file
  // Validate configuration
  // Return typed config
}
```

### Error Handling with Retries
```csharp
// C# example
public async Task<Result> ExecuteWithRetryAsync<T>(
    Func<Task<T>> operation,
    int maxRetries = 3)
{
    // Implement exponential backoff
    // Log retry attempts
    // Return result or throw
}
```

## What to Avoid
- Don't create god objects or classes with too many responsibilities
- Avoid circular dependencies between modules
- Don't use global state unless absolutely necessary
- Avoid premature optimization
- Don't ignore compiler/linter warnings
- Don't commit commented-out code
- Avoid magic numbers - use named constants
- Don't log sensitive information (PII, credentials)

## Review Checklist
Before suggesting code, ensure:
- [ ] Code follows language-specific best practices
- [ ] Security considerations are addressed
- [ ] Error handling is comprehensive
- [ ] Logging is appropriate and informative
- [ ] Tests are included (when applicable)
- [ ] Documentation is clear and complete
- [ ] Performance implications are considered
- [ ] Code fits the existing architecture
- [ ] Dependencies are justified and minimal
