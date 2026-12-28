---

inclusion: manual

---

# MEVEE diagrams

## Use case

The Organizer and the Guest are outside the MEVEE box. The lines show typical roles, not permissions, and one person can be both organizer and guest.

```mermaid
flowchart LR
    Organizer([Organizer])
    Guest([Guest])
    subgraph MEVEE
        create(Create event)
        add(Add item)
        remove(Remove item)
        claim(Claim item)
        cancel(Cancel claim)
        complete(See when list is complete)
        delete(Delete event)
    end
    Organizer --- create
    Guest --- claim
    Organizer --- add
    Guest --- add
    Organizer --- remove
    Guest --- remove
    Organizer --- cancel
    Guest --- cancel
    Organizer --- complete
    Guest --- complete
    Organizer --- delete
    Guest --- delete
```

## Deployment

The browser talks to the Node server over HTTP, and the server reads and writes the JSON file on the same local computer.

```mermaid
flowchart LR
    Browser["Browser (same computer or local network)"]
    subgraph Computer["Local computer"]
        Server["Node server (node:http)"]
        File[("JSON file")]
    end
    Browser -- "HTTP: page and JSON API" --> Server
    Server -- "File read and write" --> File
```
