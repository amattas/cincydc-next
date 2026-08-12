Confirmations and short forms (RSVP, sign-up). The overlay is fixed and viewport-centered by default. Pass `contained` only when the modal must sit inside a bounded preview box (that parent needs `position: relative`).

```jsx
<Dialog title="rsvp.sh" onClose={close} footer={<><Button variant="ghost">Cancel</Button><Button>Confirm</Button></>}>…</Dialog>
```
