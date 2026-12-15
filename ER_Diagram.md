
```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : makes
    COURTS ||--o{ BOOKINGS : receives

    USERS {
        INTEGER id PK
        TEXT name
        TEXT email UK
        TEXT password_hash
        TEXT role
    }

    COURTS {
        INTEGER id PK
        TEXT name UK
        TEXT sport
        INTEGER price_per_hour
        INTEGER is_active
    }

    BOOKINGS {
        INTEGER id PK
        INTEGER user_id FK
        INTEGER court_id FK
        TEXT play_date
        INTEGER start_hour
        INTEGER hours
        INTEGER amount
        TEXT status
    }
```
