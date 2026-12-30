out vec2 tc;
void main(){
 tc=.5*(position.xy+1.);
 gl_Position=vec4(position.xy,1.,1.);
}
