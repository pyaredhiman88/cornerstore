import { GraphQLError } from "graphql";

// Refuse questions nested deeper than `max` levels, before anything runs
export function maxDepth(max) {
    return context => ({
        Field(node, key, parent, path, ancestors) {
            const depth = ancestors.filter(a => a.kind === "Field").length + 1;
            if (depth > max) {
                const message = `Questions may nest ${max} levels at most`;
                context.reportError(new GraphQLError(message, { nodes: [node] }));
            }
        }
    });
}
