# Roja e ofertës in simple words

**Written:** 25 Nov 2026, as a plain-language version of the explanation given in the chat on 24 Nov 2026.
**The exact rules** are in the blueprint (`2-roja-e-ofertes-blueprint-v1.md` in this folder). All numbers here are demo data.

---

## 1. The idea

Think of airport security. Every bag goes through the scanner before it gets on the plane. The scanner does not pack the bag and does not change what is inside. It only looks, and then it says one of three things: go, wait for a supervisor, or this cannot fly.

**Roja e ofertës is that scanner for offers.** Every offer passes it between "prepared" and "sent to the client". It never writes or changes the offer. It checks the offer and says who must decide.

## 2. The three lights

| Light | When | What happens |
|---|---|---|
| **Green** | every check passes and the offer is not big [up to €500,000] | the lead engineer creates the PDF |
| **Amber** | a check fails, something is missing, or the offer is big | one owner decides. Both owners decide when the margin is very thin [under 12%] or the offer is very big [above €2,000,000] |
| **Red** | a technical check that protects the equipment fails | nobody can approve it. The engineer fixes the design and the guard runs again |

With an amber light the owner has three choices: approve as an exception (he must write the reason), approve with a condition, or return the offer with a comment.

## 3. What it checks: 20 checks in three groups

1. **Money** (9 checks, the owners set the limits): price per Wp, margin, discount, offer value, a cost on every line, how old the costs are, advance, validity, reserve.
2. **Nothing forgotten** (3 checks, the lead engineer sets the list): every cost group is priced or excluded in writing, the quantities match the material list, the documents are on file.
3. **Technical** (8 checks, the lead engineer sets the limits): DC/AC ratio, string voltage in the cold, MPPT window, current per MPPT, inverter inputs, grid capacity, promised yield, mounting against roof type.

Each check gives one of five answers:

| Answer | Meaning |
|---|---|
| Kalon | inside the limit |
| Vërejtje | a warning. It does not stop the offer |
| Dështon | outside the limit. The offer needs an approval |
| Mungon | data is missing, so the check cannot run. It counts like Dështon |
| Bllokon | the offer cannot be sent, with or without an approval |

## 4. What it reads

The guard types nothing itself. It reads what is already in the app.

| From | It takes |
|---|---|
| Projekti teknik | panels, strings, inverters, roof type, grid capacity |
| Lista e materialit | the quantity of every item |
| Stoku | the cost of every item, with its date and source |
| The engineer | price, discount, payment plan, validity |
| Kufijtë | the limits |

## 5. Who it tells

| Who or what | What they get |
|---|---|
| The engineer | the result of every check on the offer page, and how to fix a failed one |
| The owners | an item in "Kërkon vendimin tënd" on Pasqyra, and a line in the morning brief when it waits more than a working day |
| Gjurmët | every run, approval, exception and limit change |
| Paratë, Financa, Stoku | after the client accepts: the costs become the project budget, the payment plan becomes the këste, the material list opens the stock request |
| Raporti i rojës | which check stops offers most often, and the offered margin next to the real one |

## 6. Five rules to remember

1. The guard checks. It never changes the offer.
2. The limits live in a table (Kufijtë), with an owner and a date. They are not in code and not in an AI prompt. The checks are formulas, so no AI decides anything.
3. Missing data counts as a fail.
4. One approval is for one version. A change to price, quantities, terms or equipment makes a new version, and the guard runs again.
5. Nobody approves their own offer.

## 7. One example

Offer OF-2026-031, Depo Lipjan, 605.52 kWp on a roof. Kalkulo's price is €336,000. The client asks for a discount and the engineer types €318,000.

| Check | Result |
|---|---|
| Price per Wp: €0.525, inside the band €0.50–0.75 | Kalon |
| Margin: 18.7%, the lowest allowed is 20% | Dështon |
| Roof statics report: not loaded | Mungon |
| Panel cost: 73 days old, the limit is 45 | Vërejtje |

In total 17 checks pass, 1 fails, 1 is missing and 1 is a warning. The light is amber and the offer goes to one owner. The guard also shows the price that would pass without anybody's approval: €323,138.

## 8. Where the "Ofertë e re" page fits

"Ofertë e re" is the page where an offer is written every day. It shows the guard's light all the time, in the right column, while the engineer or the owner changes panels, costs and price. A problem is seen when it appears, and next to it there is a button that fixes it where a fix exists.
