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

The browser, the Node server and the JSON file are all on one computer. The server accepts connections only from that computer.

```mermaid
flowchart LR
    subgraph Computer["Local computer"]
        Browser["Browser"]
        Server["Node server (node:http)"]
        File[("JSON file")]
    end
    Browser -- "HTTP: page and JSON API" --> Server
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
