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

Guests use the website. The Node server is for development, and accepts connections only from its own computer. Both use the same rules.js and api.js.

```mermaid
flowchart LR
    subgraph Phone["Guest's phone or computer"]
        Guest["Browser"]
    end
    subgraph Cloud["Cloudflare"]
        Worker["Worker: page and API"]
        Object[("One Durable Object per event")]
    end
    subgraph Computer["Developer's computer"]
        Browser["Browser"]
        Server["Node server (node:http)"]
        File[("JSON file")]
    end
    Guest -- "HTTPS" --> Worker
    Worker -- "Requests for one event" --> Object
    Browser -- "HTTP" --> Server
    Server -- "File read and write" --> File
```

## Domain classes

These are the ideas behind the whole project. The fields and their limits are in the class diagram of the feature's design.md, so they are written in one place only.

```mermaid
classDiagram
    class Event
    class Item
    class Claim
    Event "1" *-- "0..*" Item : lists
    Item "1" *-- "0..*" Claim : is promised by
    note for Claim "The claims of an item never add up to more than its quantity"
```
