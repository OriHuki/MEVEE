# Short business plan: MEVEE

This is a plan for the future, not a report. MEVEE has no customers and no income today. Lines marked **(assumption)** are guesses that nobody has tested yet.

## The problem and the value

People who eat together share the shopping in a group chat. The list disappears between messages, so three people bring hummus and nobody brings plates. MEVEE gives them one link with one list. Each guest sees what is missing and takes it.

- **For the organizer:** fewer messages, and one place that shows what is still missing.
- **For the guest:** a few taps on a phone. No account and no app to install.

## Who it is for

1. **First:** friends and families in Israel who plan a picnic, a barbecue or a holiday meal of about 8 to 25 people **(assumption)**.
2. **Later:** school classes, youth groups and workplaces, which hold such meals again and again **(assumption)**.

## What people use today

| Option | Good | What MEVEE does differently |
|---|---|---|
| A WhatsApp group | Everybody already has it | A list that does not move, and a count of what is missing |
| A shared spreadsheet | Free and flexible | Easier on a phone, and nobody can take more than what is missing |
| [SignUpGenius](https://www.signupgenius.com/resources/signupgenius-cost) | Guests need no account. Has reminders | No ads. Its free plan [shows ads](https://www.signupgenius.com/resources/signupgenius-ads-how-to-remove) |
| [Perfect Potluck](https://perfectpotluck.com/help.php) | Free. Guests need no account | Asks for no email address |

The idea is not new. MEVEE can win only by being simpler, and by fitting people who write in Hebrew. The names can be in Hebrew today, but the buttons are still in English.

## How people find it

Each event link brings new people: one organizer sends it to about 10 guests **(assumption)**. If one guest in 20 later creates an event, that is one new event for every two events **(assumption)**. No money goes to advertising in the first year.

## Costs

| Stage | Hosting | Notes |
|---|---|---|
| Now | 0 | [Cloudflare's free plan](https://developers.cloudflare.com/durable-objects/platform/pricing/) allows 100,000 requests a day |
| Growth | From 5 US dollars a month | The paid plan, needed only after the free limit |
| A name of its own, such as mevee.com | About 15 US dollars a year **(assumption)** | Nobody has checked which names are free |

How far the free plan goes: 10 guests who each open the event 3 times, at 4 requests each time, plus about 30 changes, make about 150 requests for one event **(assumption)**. That is room for about 650 events a day.

Work time is the real cost, and it is not counted here.

## Possible income

The basic list stays free, because each guest is also a future organizer.

| Idea | Price | Opinion |
|---|---|---|
| **Extras for one event:** own colors, a picture, an organizer link | 3 US dollars, once **(assumption)** | Try first. Two sales a month pay for the hosting, before payment fees |
| A yearly plan for schools and workplaces | 30 US dollars a year **(assumption)** | Later. Needs accounts |
| A button to an online supermarket, for a fee | Unknown | Later. Needs a partner |
| Ads, or selling data | - | No. It breaks the promise in the privacy rules |

## Steps, and when to stop

| Step | Continue if |
|---|---|
| 1. Try it at 5 real events | At least 3 organizers say they would use it again |
| 2. Hebrew buttons and an organizer link | 30 events in one month |
| 3. Offer the extras to organizers | At least 3 in 100 organizers pay |

If a step does not reach its number after three months, stop or change the idea. MEVEE has no analytics, so the numbers come from asking organizers and from Cloudflare's own count of requests.

## Risks

- **People stay with WhatsApp.** This is the biggest risk. Step 1 tests it before anything is built.
- **A list is needed only a few times a year.** That is why the first price is for one event, not for a month.
- **A stranger with the link changes a list.** The organizer link in step 2 answers this.
- **Rules.** Before taking money or growing, a professional should check privacy, consumer and tax duties. This plan is not legal advice.
