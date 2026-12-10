/** The training index. A course belongs to a topic when its title starts with one of the topic's prefixes.
 *  The slugs match the folders listed in the API's ResourcesController. */
export const topics = [
  { slug: 'dotnet', name: '.NET', prefixes: ['.net'] },
  { slug: 'oracle', name: 'Oracle', prefixes: ['oracle'] },
  { slug: 'frontend', name: 'Frontend', prefixes: ['frontend'] },
  { slug: 'backend', name: 'Backend', prefixes: ['backend'] },
  { slug: 'salesforce', name: 'Salesforce', prefixes: ['salesforce'] },
  { slug: 'vibecoding', name: 'Vibe Coding', prefixes: ['vibe coding'] },
  { slug: 'agenticai', name: 'Agentic AI', prefixes: ['agentic ai'] },
  { slug: 'softskills', name: 'Soft Skills', prefixes: ['soft skills'] },
]
