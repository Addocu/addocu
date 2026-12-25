# Changelog

All notable changes to Addocu will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.2.1] - 2026-12-25

### Changed
- Sidebar: the list of features planned for Pro matches the website.

### Fixed
- A Tag Manager container that fails in one workspace no longer leaves partial rows in the sheets.
- Names that start with `-` or `@` are written as text, like those that start with `=` or `+`.

## [2.2.0] - 2026-12-25

### Added
- Dashboard: Tag Manager health with the tags and triggers to review, element counts per audit, JSON export, light and dark themes, and an empty state.
- Dashboard: lists of paused tags, unused variables, GA4 properties with two-month data retention and web streams with enhanced measurement off. Tag types show their name instead of the API code.
- Sidebar: status of each service, filter help, and messages that explain how to fix permission and multiple-account errors.
- Tests for the audits (`node --test`).

### Changed
- Redesigned sidebar and dashboard. The dashboard no longer loads a chart library.
- New menu labels. Connection tests, the account check and reauthorization are under Troubleshooting.
- All services use OAuth. API keys are no longer used.
- Reauthorize permissions asks for every missing permission in one step.
- Removed emoji from the interface, the sheets and the logs.
- Rewrote the documentation and removed features that Addocu does not have.

### Fixed
- Log entries stay in the LOGS sheet. They are no longer copied to Cloud Logging.
- The dashboard opened from the menu shows its data when several Google accounts are signed in.
- Element counts exclude header rows and empty sheets.

### Removed
- OAuth2 test, simplified diagnostics and Force All Permissions. Test connections and Reauthorize permissions replace them.

## [2.1.0] - 2025-09-06

### BREAKING CHANGES
- Looker Studio API Migration: Google discontinued API Key support, migrated to OAuth2 authentication
- API Keys no longer supported for Looker Studio (automatic migration to OAuth2)
- Users must re-authorize if using older versions

### Fixed
- CRITICAL: Fixed "API keys are not supported by this API" error in Looker Studio
- CRITICAL: Fixed "Servicio no soportado: lookerStudio" authentication error
- CRITICAL: Fixed dashboard generation "columns do not match" error
- Looker Studio endpoint: Updated to correct `/assets:search` endpoint with required parameters
- Service name consistency: Resolved lookerStudio vs looker naming conflicts

### Changed
- Looker Studio authentication: Migrated from API Key to OAuth2 (Google requirement)
- Unified authentication: GA4, GTM, and Looker Studio now all use OAuth2
- Improved error messages: More descriptive OAuth2 and API migration guidance
- Dashboard generation: Refactored header writing to prevent dimension mismatches
- Configuration UI: Updated to reflect OAuth2 migration (API Key field preserved for compatibility)

### Added
- Migration documentation: Comprehensive guide for OAuth2 transition
- Enhanced diagnostics: Better OAuth2 validation and troubleshooting
- Backwards compatibility: API Key configurations preserved but ignored
- Improved testing strategy: Comprehensive testing documentation for critical fixes

### Technical
- OAuth2 scopes: Updated Looker Studio to use `https://www.googleapis.com/auth/datastudio`
- Endpoint URLs: Corrected Looker Studio API endpoints to match current Google specifications
- Error handling: Enhanced OAuth2 token validation and error reporting
- Service configuration: Unified authentication configuration across all Google services

### Migration Guide
- Automatic migration: v2.1+ automatically handles OAuth2 transition
- No user action required for existing OAuth2 authorized users

### Security
- Enhanced authentication: OAuth2 provides better security than API Keys
- Google Workspace compliance: Meets Google's enterprise security requirements
- Token management: Automatic OAuth2 token renewal and validation

## [1.0.0] - 2025-09-06

### Added
- Initial public release of Addocu Community Edition
- Google Analytics 4 complete audit with properties, custom dimensions, metrics, and conversion events
- Google Tag Manager deep dive with tags, triggers, variables, and version comparison
- Looker Studio census with reports, data sources, and sharing analysis
- Interactive dashboard with visual summary and health checks
- Comprehensive logging system for debugging and audit trails
- Configuration sidebar for API key management
- Connectivity diagnostics for API testing
- Multi-account support for different Google accounts
- Data isolation using PropertiesService.getUserProperties()
- Complete documentation with README, CONTRIBUTING, and guides
- Open source release under CC BY-NC-SA 4.0 license

### Security
- Secure API key storage in user properties
- No external data transmission - everything stays in user's Google account
- OAuth 2.0 compliance for authentication
- Comprehensive error handling without exposing sensitive information

### Technical
- Modular architecture with dedicated synchronization modules
- Error recovery mechanisms for API failures
- Rate limiting to prevent quota exhaustion
- Performance optimization for efficient API calls
- Google Apps Script implementation for seamless Google Workspace integration

## [0.9.0-beta] - 2025-08-15

### Added (Beta Release)
- Beta version for community testing
- Core GA4 functionality with basic property auditing
- GTM basic integration for tags and triggers
- Looker Studio initial support for report listing
- Basic dashboard with summary information
- Configuration system for API key setup

### Fixed
- API quota management improvements
- Error handling for missing permissions
- Data formatting inconsistencies

### Changed
- Improved user interface based on beta feedback
- Enhanced error messages for better user experience
- Optimized API calls for better performance

## [0.5.0-alpha] - 2025-07-01

### Added (Alpha Release)
- Initial proof of concept for Google Analytics 4 auditing
- Basic Google Tag Manager integration
- Simple configuration interface
- Preliminary dashboard functionality

### Technical Notes
- Alpha version for internal testing only
- Limited functionality compared to final release
- Experimental API integration

---

## Types of Changes

- `Added` for new features
- `Changed` for changes in existing functionality
- `Deprecated` for soon-to-be removed features
- `Removed` for now removed features
- `Fixed` for any bug fixes
- `Security` for vulnerability fixes

## Release Notes Format

Each release includes:
- Version number following semantic versioning
- Release date in YYYY-MM-DD format
- Summary of changes organized by type
- Breaking changes clearly marked
- Migration guides when needed
- Known issues if any

## Future Versioning

### Community Edition (Always Free)
- Major versions (2.0.0, 3.0.0) for significant architectural changes
- Minor versions (1.1.0, 1.2.0) for new features and integrations
- Patch versions (1.0.1, 1.0.2) for bug fixes and improvements

### Addocu Pro (Future Commercial Version)
- Separate versioning from Community Edition
- Independent roadmap with advanced features
- Community Edition will always remain fully functional and free
