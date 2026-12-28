# Food Ordering

The domain of a single-restaurant, pickup-only food ordering website: guests browse the menu, place an order, and Staff prepare it for pickup. The system does not handle accounts, payment, or delivery.

## Menu

**Menu**:
The complete set of **MenuItems** the restaurant offers, grouped into **Categories**.

**Category**:
A named grouping of **MenuItems** on the **Menu**, such as rice dishes or drinks.
_Avoid_: Menu section, group

**MenuItem**:
A dish or drink offered by the restaurant, with a price and an availability state. A sold-out **MenuItem** stays visible on the **Menu** but cannot be ordered.
_Avoid_: Product, dish, item, food

## Ordering

**Customer**:
A person who places an **Order**, identified only by the name and phone number given at checkout. A **Customer** has no account in the system.
_Avoid_: User, buyer, member, account

**Cart**:
The **MenuItems** and quantities a **Customer** has selected in the browser but not yet submitted. A **Cart** becomes an **Order** only at checkout.
_Avoid_: Basket, bag

**Order**:
A **Customer**'s request to pick up one or more **MenuItems** from the restaurant, identified by an order number that **Staff** call out when it is ready. An **Order** carries no payment, delivery, or table information.
_Avoid_: Purchase, transaction, bill, receipt, ticket

**OrderItem**:
A line on an **Order** that records the **MenuItem** name and unit price at the moment the **Order** was placed, together with the quantity ordered.
_Avoid_: Line item, cart item

**Order Status**:
The stage of an **Order**: `PENDING`, `PREPARING`, `READY`, `COMPLETED`, or `CANCELLED`. Only **Staff** change an **Order Status**, and only forward along the fulfillment stages or to `CANCELLED`.
_Avoid_: Status, state

## Fulfillment

**Staff**:
A restaurant worker who prepares **Orders**, advances their **Order Status**, and can cancel them. **Staff** have no login in the system.
_Avoid_: Admin, administrator, user, employee

**Pickup**:
The only way a **Customer** receives an **Order**: collecting it at the restaurant in person once its **Order Status** is `READY`. Payment is made in person at the counter and is not tracked by the system.
_Avoid_: Delivery, dine-in, takeaway
