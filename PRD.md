# SETU Product Requirements Document

All government institutions, emergency services, welfare schemes and legal references in SETU must be Indian and should link only to official Government of India or state government sources.

## Goal

Provide military families with a centralized, verified, secure support network for community connection, official resources, crisis information, events, and account-managed communication.

## Primary users

- Military spouses
- Military parents
- Siblings
- NGOs
- Counsellors
- Community administrators
- Platform administrators

## Functional requirements

- Registration and login with encrypted passwords and JWT sessions
- Role selection and administrator verification
- User, role, and verification management
- Joinable topic/location-based communities
- Real-time text and attachment chat
- Voice recording
- Community member moderation
- Official resource library
- Events and event registration
- Emergency announcement and crisis resource access
- Admin dashboard metrics

## Non-functional requirements

- HTTPS in production
- Mobile-responsive interface
- Passwords hashed using bcrypt
- JWT token expiration
- API rate limiting
- Maximum 25 MB chat attachment size
- MongoDB persistence
- Protected administrator routes
- No real-time GPS or official military database integration

## Key metrics

- Monthly active users
- Community engagement
- User retention
- Time to verification
- Crisis resource access
