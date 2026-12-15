// Screens are data. Here a few rules write them, so the example runs with no model and no API key.
// In a real app this is where a model is asked (see app/api/screen/route.js).
// `role` says "this is the same thing as on the previous screen": order-1042 is a card on one screen and the heading on the next.
const orders = [
  { id: 'order-1042', title: 'Desk lamp', status: 'Arrives Friday', lines: [['Ordered', 'Mon'], ['Shipped', 'Wed'], ['Arrives', 'Fri']] },
  { id: 'order-1038', title: 'Standing mat', status: 'Delivered', lines: [['Ordered', 'Dec 2'], ['Delivered', 'Dec 5']] },
  { id: 'order-1031', title: 'Monitor arm', status: 'Refund in progress', lines: [['Returned', 'Dec 1'], ['Refund', 'by Dec 16']] },
];

export const home = () => ({
  id: 'orders',
  transition: 'back',
  blocks: [
    { type: 'Hero', role: 'title', props: { title: 'Your orders', subtitle: 'Press one to open it' } },
    { type: 'Grid', children: orders.map((o) => ({ type: 'Card', role: o.id, props: { title: o.title, body: o.status, say: `open ${o.id}` } })) },
  ],
});

const detail = (o) => ({
  id: 'order',
  transition: 'drill',
  blocks: [
    { type: 'Hero', role: o.id, props: { title: o.title, subtitle: o.status } },
    { type: 'List', props: { items: o.lines.map(([label, meta]) => ({ label, meta })) } },
    { type: 'Chips', props: { items: ['Back to orders'] } },
  ],
});

// What the person said or pressed → the next screen.
export function respond(text) {
  const order = orders.find((o) => text === `open ${o.id}`);
  return order ? detail(order) : home();
}
