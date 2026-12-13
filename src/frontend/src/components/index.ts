//@ts-ignore
import SvgIcon from '@/components/SvgIcon/index.vue';
import PageTitle from '@/components/PageTitle/index.vue';

const allGlobalComponent: any = { SvgIcon, PageTitle };

export default {
  install(app: any) {
    Object.keys(allGlobalComponent).forEach(key => {
      app.component(key, allGlobalComponent[key]);
    });
  },
};
