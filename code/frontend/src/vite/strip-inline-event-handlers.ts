import type { CompilerOptions } from "vue/compiler-sfc";

type NodeTransform = NonNullable<CompilerOptions["nodeTransforms"]>[number];

// node types of @vue/compiler-core (NodeTypes.ELEMENT, NodeTypes.ATTRIBUTE, ElementTypes.ELEMENT)
const ELEMENT_NODE = 1;
const ATTRIBUTE_NODE = 6;
const NATIVE_ELEMENT = 0;

// inline event handler attributes of native elements, e.g. `onclick` or `ondragover`
const INLINE_EVENT_HANDLER = /^on[a-z]+$/;

/**
 * Creates a Vue template compiler transform that removes inline event handler attributes (e.g. `ondragover="..."`)
 * from native elements in the templates of a single npm package. Inline event handlers are blocked by the Content
 * Security Policy (script-src-attr).
 *
 * @param packageName the name of the npm package whose templates are changed
 */
export const stripInlineEventHandlers = (packageName: string): NodeTransform => {
    const packagePath = `/node_modules/${packageName}/`;
    const reported = new Set<string>();

    return (node, context) => {
        if (node.type !== ELEMENT_NODE || node.tagType !== NATIVE_ELEMENT) {
            return;
        }
        // normalize windows paths
        if (!context.filename.replaceAll("\\", "/").includes(packagePath)) {
            return;
        }
        node.props = node.props.filter(prop => {
            if (prop.type !== ATTRIBUTE_NODE || !INLINE_EVENT_HANDLER.test(prop.name)) {
                return true;
            }
            const key = `${context.filename}|${node.tag}|${prop.name}`;
            if (!reported.has(key)) {
                reported.add(key);
                console.info(`removed inline event handler '${prop.name}' of <${node.tag}> in ${context.filename}`);
            }
            return false;
        });
    };
};
