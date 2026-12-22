import bpy,json,sys
out={}
for m in bpy.data.materials:
    if not m.use_nodes: out[m.name]=list(m.diffuse_color); continue
    b=next((n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED"),None)
    if not b: out[m.name]=list(m.diffuse_color); continue
    bc=b.inputs["Base Color"]
    out[m.name]=list(m.diffuse_color) if bc.is_linked else list(bc.default_value)
json.dump(out,open(sys.argv[-1],'w'))
