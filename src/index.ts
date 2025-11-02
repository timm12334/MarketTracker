export function hello(name: string): string {
  return `Hello, ${name}`;
}

// Allow running as a script during development
if (require.main === module) {
  // eslint-disable-next-line no-console
  console.log(hello('world'));
}

