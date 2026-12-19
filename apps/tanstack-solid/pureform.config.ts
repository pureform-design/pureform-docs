import { docsComponents } from "@pureform-docs/preset";
import { pureform } from "@pureform/preset";

export default pureform({
    components: ({ defaults, helpers }) => ({
        ...defaults,
        ...docsComponents(helpers),
    }),
});
