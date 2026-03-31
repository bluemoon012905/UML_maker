# UML_maker

Static browser app for writing plaintext UML and rendering it as a visual class diagram.

## What it does

This project now ships as a fully static frontend:

- `index.html` provides the UI
- `app.js` parses a compact plaintext UML format in the browser
- `styles.css` renders the editor and SVG diagram preview

There is no backend and no build step required. You can host it on GitHub Pages, Netlify, Vercel static hosting, Cloudflare Pages, or any basic file server.

## Local usage

Open [index.html](/home/bluey/personal/UML_maker/index.html) directly in a browser, or serve the folder with a simple static server.

Example:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Plaintext UML format

The interpreter uses a small line-based syntax.

### Classes

```text
class User
class Admin extends User
```

### Members

Indented lines under a class become attributes or methods.

```text
class User
  +id: UUID
  +email: string
  +login(password: string): boolean
```

### Relationships

Supported relationship operators:

- `--` association
- `-->` directed association
- `*--` composition
- `o--` aggregation
- `extends` or `<|--` inheritance

Examples:

```text
User --> Session : creates
Team o-- User : contains
Admin *-- Role : owns
BaseClass <|-- ChildClass
```

### Notes

```text
note Security: Session tokens expire after 15 minutes
```

## Example input

```text
# Classes can define fields and methods
class User
  +id: UUID
  +email: string
  +login(password: string): boolean

class Session
  +token: string
  +expiresAt: DateTime

class Team
  +name: string
  +members(): User[]

class Admin extends User
  +invite(user: User): void
  +deactivate(user: User): void

class Role
  +name: string

User --> Session : creates
Team o-- User : contains
Admin *-- Role : owns
Admin --> Team : manages

note Security: Session tokens expire after 15 minutes
```

## Static hosting

Because the app is plain HTML, CSS, and JavaScript, deployment is just uploading these files:

- [index.html](/home/bluey/personal/UML_maker/index.html)
- [app.js](/home/bluey/personal/UML_maker/app.js)
- [styles.css](/home/bluey/personal/UML_maker/styles.css)

No server-side runtime is needed.
