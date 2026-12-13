# SETU Architecture

```mermaid
flowchart LR
  Browser[React Web Client] -->|HTTPS REST| API[Node and Express API]
  Browser <-->|Socket.IO| API
  API --> Mongo[(MongoDB Atlas)]
  API --> Uploads[Attachment Storage]
  API --> JWT[JWT Authentication]
  API --> Roles[RBAC and Admin Middleware]
```

## Entity relationship

```mermaid
erDiagram
  USER ||--o{ COMMUNITY_MEMBER : joins
  COMMUNITY ||--o{ COMMUNITY_MEMBER : has
  USER ||--o{ MESSAGE : sends
  COMMUNITY ||--o{ MESSAGE : contains
  COMMUNITY ||--o{ COMMUNITY_ADMIN : manages
  USER ||--o{ COMMUNITY_ADMIN : administers
  USER ||--o{ EVENT_ATTENDEE : registers
  EVENT ||--o{ EVENT_ATTENDEE : has
  ADMIN ||--o{ ANNOUNCEMENT : publishes
```
